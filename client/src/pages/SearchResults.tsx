import { useQuery } from "@tanstack/react-query";
import { Navigate, useSearchParams } from "react-router-dom";
import BusCard from "../components/BusCard";
import SearchForm from "../components/SearchForm";
import { api, getErrorMessage } from "../lib/api";
import { formatDate } from "../lib/format";
import type { SearchResponse, TimeOfDay } from "../types/api";

const TIME_FILTERS: { value: TimeOfDay; label: string }[] = [
    { value: "morning", label: "Morning (5am-12pm)" },
    { value: "afternoon", label: "Afternoon (12-6pm)" },
    { value: "night", label: "Night (6pm-midnight)"},
];

function isTimeOfDay(value: string | null): value is TimeOfDay {
    return value === "morning" || value === "afternoon" || value === "night";
}

export default function SearchResults() {
    // The URL is the source of truth for this page, so results can be bookmarked and shared.
    const [params, setParams] = useSearchParams();
    const from = params.get("from");
    const to = params.get("to");
    const date = params.get("date");
    const timeParam = params.get("time");
    const time = isTimeOfDay(timeParam) ? timeParam : null;
    const passengers = Number(params.get("passengers") ?? 1);
    const hasSearch = Boolean(from && to && date);

    const query = useQuery({
        queryKey: ["schedules", from, to, date, time], // a new key = a new request (and its own cache)
        queryFn: async({ signal }) => {
            const { data } = await api.get<SearchResponse>("/routes/search", {
                params: { from, to, date, ...(time ? {time} : {}) },
                signal, // cancels the request if the user leaves the page
            });
            return data;
        },
        enabled: hasSearch,
    });

    if (!hasSearch) return <Navigate to="/" replace />;

    const toggleTime = (value: TimeOfDay) => {
        const next = new URLSearchParams(params);
        if (time === value) next.delete("time");
        else next.set("time", value);
        setParams(next, { replace: true });
    };

    return (
        <div className="mx-auto max-w-5xl px-4 py-6">
            <SearchForm defaults={{ from: from ?? undefined, to: to ?? undefined, date: date ?? undefined, passengers }} />

            <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold">
                        {from} → {to}
                    </h2>
                    <p className="text-sm text-slate-600">{date && formatDate(date)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {TIME_FILTERS.map((f) => (
                        <button
                            key={f.value}
                            onClick={() => toggleTime(f.value)}
                            aria-pressed={time === f.value}
                            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                                time === f.value
                                ? "border-brand bg-brand text-white"
                                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="mt-4 space-y-4">
                {query.isPending && (
                    <>
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="h-40 animate-pulse rounded-xl bg-slate-200" />
                        ))}
                    </>
                )}

                {query.isError && (
                    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
                        <p className="font-medium">{getErrorMessage(query.error)}</p>
                        <button onClick={() => query.refetch()} className="mt-2 text-sm font-semibold underline">
                            Try again
                        </button>
                    </div>
                )}

                {query.isSuccess && query.data.count === 0 && (
                    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600">
                        <p className="font-medium">No buses found for this search.</p>
                        <p className="mt-1 text-sm">Try another date or remove the time filter.</p>
                    </div>
                )}

                {query.isSuccess && query.data.results.map((s) => <BusCard key={s.id} schedule={s} />)}
            </div>
        </div>
    );
}