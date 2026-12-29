import { useCallback, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import BookingSummary from "../components/BookingSummary";
import CountdownTimer from "../components/CountdownTimer";
import SeatMap from "../components/SeatMap";
import { formatINR, formatTime } from "../lib/format";
import { useSeatStore } from "../stores/seatStore";

export default function SeatSelection() {
    const { scheduleId } = useParams();
    const navigate = useNavigate();
    const schedule = useSeatStore((s) => s.schedule);
    const [notice, setNotice] = useState<string | null>(null);

    const handleExpire = useCallback((seatNumbers: string[]) => {
        setNotice(`Your hold on seat ${seatNumbers.join(", ")} ran out. Pick the seat again to continue.`);
    }, []);

    // Opened without choosing a bus first (or a different bus): send the user back to search
    if (!schedule || schedule.id !== scheduleId) return <Navigate to="/" replace />;

    return (
        <div className="mx-auto max-w-5xl px-4 py-6">
            <button onClick={() => navigate(-1)} className="text-sm font-medium text-brand underline">
                ← Back to results
            </button>

            <div className="mt-3 flex flex-wrap items-end jsutify-between gap-2">
                <div>
                    <h1 className="text-2xl font-bold">
                        {schedule.route.from} → {schedule.route.to}
                    </h1>
                    <p className="text-sm text-slate-600">
                        {schedule.bus.name} · departs {formatTime(schedule.departureTime)}
                    </p>
                </div>
                <p className="text-sm text-slate-600">
                    <span className="text-lg font-bold text-brand-dark">{formatINR(schedule.baseFare)}</span> per seat
                </p>
            </div>

            <div className="mt-4 space-y-3">
                <CountdownTimer scheduleId={schedule.id} onExpire={handleExpire}  />
                {notice && (
                    <div role="status" className="flex items-start justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                        <span>{notice}</span>
                        <button onClick={() => setNotice(null)} aria-label="Dismiss message" className="font-bold">
                            x
                        </button>
                    </div>
                )}
            </div>

            <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_340px]">
                <SeatMap scheduleId={schedule.id} farePerSeat={schedule.baseFare} onMessage={setNotice} />
                <BookingSummary />
            </div>
        </div>
    );
}