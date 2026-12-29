import { useNavigate } from "react-router-dom";
import { formatDuration, formatINR, formatTime } from "../lib/format";
import { useSeatStore } from "../stores/seatStore";
import type { BusType, ScheduleSearchResult } from "../types/api";

const TYPE_LABEL: Record<BusType, string> = {
    SEATER: "Seater",
    SLEEPER: "Sleeper",
    AC_SLEEPER: "AC Sleeper",
}

export default function BusCard({ schedule }: { schedule: ScheduleSearchResult }) {
    const navigate = useNavigate();
    const setSchedule = useSeatStore((s) => s.setSchedule);
    const departed = new Date(schedule.departureTime).getTime() < Date.now();

    const selectSeats = () => {
        setSchedule(schedule); // keeps the bus details and fare; a different bus clears earlier seats
        navigate(`/schedules/${schedule.id}/seats`);
    }

    return (
        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-base font-semibold">{schedule.bus.name}</h3>
                    <span className="mt-1 inline-block rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
                        {TYPE_LABEL[schedule.bus.type]}
                    </span>
                </div>
                <div className="text-right">
                    <p className="text-xl font-bold text-brand-dark">{formatINR(schedule.baseFare)}</p>
                    <p className="text-xs text-slate-500">per seat</p>
                </div>
            </div>

            <div className="mt-4 flex items-center gap-3">
                <div>
                    <p className="text-lg font-semibold">{formatTime(schedule.departureTime)}</p>
                    <p className="text-xs text-slate-500">{schedule.route.from}</p>
                </div>
                <div className="flex flex-1 flex-col items-center text-xs text-slate-500">
                    <span>{formatDuration(schedule.departureTime, schedule.arrivalTime)}</span>
                    <span className="my-1 h-px w-full bg-slate-300" />
                    <span>{schedule.route.distanceKm} km</span>
                </div>
                <div className="text-right">
                    <p className="text-lg font-semibold">{formatTime(schedule.arrivalTime)}</p>
                    <p className="text-xs text-slate-500">{schedule.route.to}</p>
                </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
                <p className="text-sm text-slate-600">{schedule.bus.totalSeats} seats</p>
                <button
                    onClick={selectSeats}
                    disabled={departed}
                    className="rounded-lg bg-cta px-5 py-2 text-sm font-semibold text-cta-text hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:hover:brightness-100"
                >
                    {departed ? "Departed" : "Select seats"}
                </button>
            </div>
        </article>
    );
}