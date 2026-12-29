import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../lib/api";
import { downloadTicketFile } from "../lib/tickets";
import type { TicketStatusResponse } from "../types/api";

export default function BookingSuccess() {
    const [params] = useSearchParams();
    const bookingId = params.get("bookingId");
    const pnr = params.get("pnr");
    const [downloading, setDownloading] = useState(false);
    const [downloadError, setDownloadError] = useState<string | null>(null);

    // The PDF is made by a background job, so ask again every 2 seconds until it is ready
    const ticket = useQuery({
        queryKey: ["ticket", bookingId],
        queryFn: async () => (await api.get<TicketStatusResponse>(`/bookings/${bookingId}/ticket`)).data,
        enabled: Boolean(bookingId),
        refetchInterval: (query) => 
            query.state.data?.status === "ready" || query.state.dataUpdateCount >= 30 ? false : 2000,
    });

    if (!bookingId) return <Navigate to="/" replace />;

    const ready = ticket.data?.status === "ready";

    const download = async () => {
        setDownloadError(null);
        setDownloading(true);
        try {
            await downloadTicketFile(bookingId, pnr);
        } catch (error) {
            setDownloadError(getErrorMessage(error));
        } finally {
            setDownloading(false);
        }
    };

    return (
        <div className="mx-auto max-w-md px-4 py-10">
            <div className="rounded-2xl bg-white p-6 text-center shadow-lg sm:p-8">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-seat-available text-2xl text-slate-900">
                    ✓
                </div>
                <h1 className="mt-4 text-2xl font-bold">Booking confirmed!</h1>
                <p className="mt-1 text-sm text-slate-600">We have also emailed your ticket.</p>

                {pnr && (
                    <div className="mt-6 rounded-xl bg-brand-light px-4 py-3">
                        <p className="text-xs font-medium uppercase tracking-wide text-brand-dark">Your PNR</p>
                        <p className="mt-1 break-all font-mono text-lg font-bold text-brand-dark">{pnr}</p>
                    </div>
                )}

                <button
                    onClick={download}
                    disabled={!ready || downloading}
                    className="mt-6 w-full rounded-lg bg-cta py-3 font-semibold text-cta-text hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:hover:brightness-100"
                >
                    {downloading ? "Downloading..." : ready ? "Download ticket (PDF)" : "Preparing your ticket..."}
                </button>

                {ticket.isError && (
                    <p role="alert" className="mt-3 text-sm text-red-700">
                        {getErrorMessage(ticket.error)}
                    </p>
                )}
                {downloadError && (
                    <p role="alert" className="mt-3 text-sm text-red-700">
                        {downloadError}
                    </p>
                )}

                <Link to="/" className="mt-6 inline-block text-sm font-semibold text-brand underline">
                    Book another trip               
                </Link>
            </div>
        </div>
    );
}