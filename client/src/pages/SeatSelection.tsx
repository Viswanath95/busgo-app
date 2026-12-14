import { Link, useParams } from "react-router-dom";

// Placeholder: the live seat map is built on Day 8
export default function SeatSelection() {
    const { scheduleId } = useParams();
    return (
        <div className="mx-auto max-w-5xl px-4 py-10">
            <h1 className="text-2xl font-bold">Seat map</h1>
            <p className="mt-2 text-slate-600">Schedule {scheduleId}. The seat map arrives on Day 8.</p>
            <Link to="/" className="mt-4 inline-block font-medium text-brand underline">
                Back to search
            </Link>
        </div>
    );
}