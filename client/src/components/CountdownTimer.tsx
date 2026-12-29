import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useSeatStore } from "../stores/seatStore";

interface CountdownTimerProps {
    scheduleId: string;
    onExpire: (seatNumbers: string[]) => void;
}

function format(ms: number): string {
    const total = Math.max(0, Math.round(ms / 1000));
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// Shows how long the earliest-expiring seat is still held. When a hold runs out the seat is
// removed from the selection and the server is told to release it.
export default function CountdownTimer({ scheduleId, onExpire }: CountdownTimerProps) {
    const selectedSeats = useSeatStore((s) => s.selectedSeats);
    const removeExpired = useSeatStore((s) => s.removeExpired);
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 250); // ticks often so the display never lags
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        const expired = removeExpired();
        if (expired.length === 0) return;
        // Harmless if the server already dropped them; it just reports them as skipped
        api.post("/seats/unlock", { scheduleId, seatIds: expired.map((s) => s.seatId) }).catch(() => {});
        onExpire(expired.map((s) => s.seatNumber));
    }, [now, removeExpired, scheduleId, onExpire]);

    if (selectedSeats.length === 0) return null;

    const remaining = Math.min(...selectedSeats.map((s) => s.lockExpiresAt)) - now;
    const urgent = remaining < 60_000;

    return (
        <div
            className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium ${
                urgent ? "bg-red-50 text-red-700" : "bg-brand-light text-brand-dark"
            }`}
            role="timer"
        >
            <span>Your seats are held for</span>
            <span className="text-lg font-bold tabular-nums">{format(remaining)}</span>
        </div>
    );
}