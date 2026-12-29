import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../lib/api";
import { MAX_PASSENGERS } from "../lib/constants";
import { useSeatStore } from "../stores/seatStore"; 
import type { DECK, LockSeatsResponse, SeatStatus } from "../types/api";

interface SeatMapProps {
    scheduleId: string;
    farePerSeat: number;
    onMessage: (message: string) => void;
}

type SeatLook = "available" | "selected" | "booked" | "locked";

const LOOK_CLASSES: Record<SeatLook, string> = {
    available: "bg-seat-available text-slate-900 hover:brightness-95 cursor-pointer",
    selected: "bg-seat-selected text-white cursor-pointer",
    locked: "bg-seat-locked text-slate-900 cursor-not-allowed opacity-80",
    booked: "bg-seat-booked text-slate-700 cursor-not-allowed opacity-70",
};

// The API may return the list directly or wrapped as { seats: [...] }; accept both.
function normalizeSeats(data: unknown): SeatStatus[] {
    if (Array.isArray(data)) return data as SeatStatus[];
    if (data && typeof data === "object" && "seats" in data && Array.isArray(data.seats)) {
        return data.seats as SeatStatus[];
    }
    return [];
}

// "A12" -> { row: "A", col: 12 }, so seats can be arranged in rows
function parseSeat(seatNumber: string) {
    const match = /^([A-Za-z]+)(\d+)$/.exec(seatNumber);
    return { row: match?.[1] ?? seatNumber, col: Number(match?.[2] ?? 0) };
}

function groupByRow(seats: SeatStatus[]): [string, SeatStatus[]][] {
    const rows = new Map<string, SeatStatus[]>();
    for (const seat of seats) {
        const { row } = parseSeat(seat.seatNumber);
        rows.set(row, [...(rows.get(row) ?? []), seat]);
    }
    return [...rows.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([row, list]) => [row, list.sort((a, b) => parseSeat(a.seatNumber).col - parseSeat(b.seatNumber).col)]);
}

const AISLE_AFTER_COLUMN = 2; // layout is 2 seats | aisle | 3 seats

export default function SeatMap({ scheduleId, farePerSeat, onMessage }: SeatMapProps) {
    const selectedSeats = useSeatStore((s) => s.selectedSeats);
    const addSeat = useSeatStore((s) => s.addSeat);
    const removeSeat = useSeatStore((s) => s.removeSeat);
    const [pendingSeatId, setPendingSeatId] = useState<string | null>(null);

    const query = useQuery({
        queryKey: ["seats", scheduleId],
        queryFn: async ({signal}) => normalizeSeats((await api.get<unknown>(`/schedules/${scheduleId}/seats`, { signal })).data),
        refetchInterval: 10_000, // the map refreshes itself every 10 seconds
        staleTime: 0,
    });

    // If the server says a seat in my selection is booked, or held by someone else, my selection
    // is out of date (for example a tab left open while another window booked it). Drop those seats.
    useEffect(() => {
        if (!query.data) return;
        const taken = useSeatStore.getState().selectedSeats.filter((mine) => {
            const seat = query.data.find((s) => s.seatId === mine.seatId);
            return seat && (seat.status === "booked" || (seat.status === "locked" && seat.lockedByYou === false));
        });
        if (taken.length === 0) return;
        taken.forEach((s) => removeSeat(s.seatId));
        onMessage(`Seat ${taken.map((s) => s.seatNumber).join(", ")} is no longer available.`);
    }, [query.data, removeSeat, onMessage]);

    const lookOf = (seat: SeatStatus): SeatLook => {
        if (selectedSeats.some((s) => s.seatId === seat.seatId)) return "selected";
        if (seat.status === "booked") return "booked";
        // a seat locked by YOU but not in the selection (e.g. after losing the tab) can be picked again
        if (seat.status === "locked" && !seat.lockedByYou) return "locked";
        return "available";
    };

    const toggleSeat = async (seat: SeatStatus) => {
        if (pendingSeatId) return;
        const look = lookOf(seat);
        if (look === "booked" || look === "locked") return;

        if (look === "selected") {
            removeSeat(seat.seatId); // update the screen first, tell the server in the background
            api.post("/seats/unlock", { scheduleId, seatIds: [seat.seatId] }).catch(() => {}).finally(() => query.refetch());
            return;
        }

        if (selectedSeats.length >= MAX_PASSENGERS) {
            onMessage(`You can book up to ${MAX_PASSENGERS} seats at a time.`);
            return;
        }

        setPendingSeatId(seat.seatId);
        try {
            const { data } = await api.post<LockSeatsResponse>("/seats/lock", { scheduleId, seatIds: [seat.seatId] });
            addSeat({
                seatId: seat.seatId,
                seatNumber: seat.seatNumber,
                fare: farePerSeat,
                lockExpiresAt: Date.now() + data.expiresInSeconds * 1000,
            });
        } catch (error) {
            onMessage(getErrorMessage(error)); // e.g. someone else locked it a moment ago
        } finally {
            setPendingSeatId(null);
            query.refetch();
        }
    };

    if (query.isPending) return <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />;

    if (query.isError) {
        return(
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
                <p className="font-medium">{getErrorMessage(query.error)}</p>
                <button onClick={() => query.refetch()} className="mt-2 text-sm font-semibold underline">
                    Try again
                </button>
            </div>
        );
    }

    const decks: DECK[] = ["LOWER", "UPPER"];

    return (
        <div className="rounded-2xl bg-white p-4 shadow-sm sm:p-6">
            <ul className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700">
                {(
                    [
                        ["available", "Available"],
                        ["selected", "Your seats"],
                        ["locked", "Held by someone else"],
                        ["booked", "Booked"],
                    ] as [SeatLook, string][]
                ).map(([look, label]) => (
                    <li key={look} className="flex items-center gap-2">
                        <span className={`inline-block h-4 w-4 rounded ${LOOK_CLASSES[look].split(" ")[0]}`} />
                        {label}
                    </li>
                ))}
            </ul>

            <div className="grid gap-8 sm:grid-cols-2">
                {decks.map((deck) => {
                    const seats = (query.data ?? []).filter((s) => s.deck === deck);
                    if (seats.length === 0) return null;
                    return (
                        <section key={deck} aria-label={`${deck === "LOWER" ? "Lower" : "Upper"} deck`}>
                            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                                {deck === "LOWER" ? "Lower deck" : "Upper deck"}
                            </h3>
                            <div className="inline-block rounded-2xl border-2 border-slate-200 p-3">
                                {groupByRow(seats).map(([row, rowSeats]) => (
                                    <div key={row} className="mb-2 flex items-center gap-2 last:mb-0">
                                        {rowSeats.map((seat) => {
                                            const look = lookOf(seat);
                                            const { col } = parseSeat(seat.seatNumber);
                                            return (
                                                <div key={seat.seatId} className={col === AISLE_AFTER_COLUMN + 1 ? "ml-5" : ""}>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleSeat(seat)}
                                                        disabled={pendingSeatId !== null}
                                                        aria-label={`Seat ${seat.seatNumber}, ${look === "selected" ? "your seat" : look}`}
                                                        aria-pressed={look === "selected"}
                                                        className={`flex h-10 w-10 items-center justify-center rounded-lg text-xs font-semibold
                                                            transition ${LOOK_CLASSES[look]} ${pendingSeatId === seat.seatId ? "animate-pulse" : ""
                                                        }`}
                                                    >
                                                        {seat.seatNumber}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ))}
                            </div>
                        </section>
                    );
                })}
            </div>

            <p className="mt-6 text-xs text-slate-500">This map refreshes automatically every 10 seconds.</p>
        </div>
    );
}