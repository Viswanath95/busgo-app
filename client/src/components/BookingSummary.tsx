import axios from "axios";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, getErrorMessage } from "../lib/api";
import { formatINR } from "../lib/format";
import { openCheckout, PaymentCancelledError, type RazorpaySuccess } from "../lib/razorpay";
import { useAuthStore } from "../stores/authStore";
import { useSeatStore } from "../stores/seatStore";
import type { CreateOrderResponse, VerifyPaymentResponse } from "../types/api";

export default function BookingSummary() {
    const navigate = useNavigate();
    const user = useAuthStore((s) => s.user);
    const schedule = useSeatStore((s) => s.schedule);
    const selectedSeats = useSeatStore((s) => s.selectedSeats);
    const updatePassengerName = useSeatStore((s) => s.updatePassengerName);
    const removeSeat = useSeatStore((s) => s.removeSeat);
    const extendAll = useSeatStore((s) => s.extendAll);
    const clearSelection = useSeatStore((s) => s.clearSelection);
    const totalFare = useSeatStore((s) => s.totalFare);

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Set when the money was taken but the server could not confirm the booking yet
    const [unconfirmed, setUnconfirmed] = useState<RazorpaySuccess | null>(null);

    if (!schedule) return null;

    const namesComplete = selectedSeats.every((s) => s.passengerName.trim().length > 0);
    const canPay = selectedSeats.length > 0 && namesComplete && !busy;

    const confirmBooking = async (payment: RazorpaySuccess) => {
        try {
            const { data } = await api.post<VerifyPaymentResponse>("/payments/verify", payment);
            setUnconfirmed(null);
            clearSelection();
            navigate(`/booking/success?bookingId=${data.bookingId}&pnr=${data.pnr}`, { replace: true });
        }catch (err) {
            // Paid, but not confirmed. verify is safe to repeat, so offer a retry instead of a dead end.
            setUnconfirmed(payment);
            setError(`Your payment went through, but we could not confirm the booking yet. ${getErrorMessage(err)}`);
        }
    };

    const pay = async () => {
        setError(null);
        setBusy(true);
        try {
            // 1. Server checks our seat locks, prices the trip and creates the Razorpay order
            const { data: order} = await api.post<CreateOrderResponse>("/payments/create-order", {
                scheduleId: schedule.id,
                passengers: selectedSeats.map((s) => ({ seatId: s.seatId, passengerName: s.passengerName.trim() })),
            });
            // The server extended every lock, so the countdown must follow
            extendAll(Date.now() + order.expiresInSeconds * 1000);

            // 2. Razorpay popup: resolves after a successful payment
            const payment = await openCheckout({
                key: order.keyId,
                amount: order.amount,
                currency: order.currency,
                order_id: order.orderId,
                name: "BusGo",
                description: `${schedule.route.from} to ${schedule.route.to}`,
                prefill: { ...(user ? { name: user.name, email: user.email } : {}) },
                theme: { color: "#3C3489" },
            });

            // 3. Server verifies the signature and writes the booking
            await confirmBooking(payment);
        }catch (err) {
            if (err instanceof PaymentCancelledError) {
                setError("Payment cancelled. Your seats stay held until the timer runs out.");
            } else if (axios.isAxiosError(err)) {
                setError(getErrorMessage(err)); // a message from our own server
            } else if (err instanceof Error) {
                setError(err.message); // e.g. Razorpay's "payment failed" reason
            } else {
                setError("Something went wrong. Please try again.");
            }
        }finally {
            setBusy(false);
        }
    };

    return (
        <aside className="rounded-2xl bg-white p-4 shadow-sm sm:p-6 lg:sticky lg:top-4">
            <h2 className="text-lg font-bold">Your booking</h2>

            {selectedSeats.length === 0 ? (
                <p className="mt-3 text-sm text-slate-600">Tap a green seat on the map to start.</p>
            ) : (
                <ul className="mt-4 space-y-4">
                    {selectedSeats.map((seat) => (
                        <li key={seat.seatId} className="rounded-xl border border-slate-200 p-3">
                            <div className="flex items-center justify-between">
                                <span className="font-semibold">Seat {seat.seatNumber}</span>
                                <span className="text-sm text-slate-600">{formatINR(seat.fare)}</span>
                            </div>
                            <label htmlFor={`name-${seat.seatId}`} className="mt-2 block text-xs font-medium text-slate-600">
                                Passenger name
                            </label>
                            <input
                                id={`name-${seat.seatId}`}
                                value={seat.passengerName}
                                maxLength={60}
                                onChange={(e) => updatePassengerName(seat.seatId, e.target.value)}
                                disabled={busy || unconfirmed !== null}
                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
                            />
                            <button
                                type="button"
                                onClick={() => {
                                    removeSeat(seat.seatId);
                                    api.post("/seats/unlock", { scheduleId: schedule.id, seatIds: [seat.seatId] }).catch(() => {});
                                }}
                                disabled={busy || unconfirmed !== null}
                                className="mt-2 text-xs font-medium text-red-600 underline disabled:opacity-50"
                            >
                                Remove seat
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {selectedSeats.length > 0 && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
                    <span className="font-medium">Total</span>
                    <span className="text-xl font-bold text-brand-dark">{formatINR(totalFare())}</span>
                </div>
            )}

            {error && (
                <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                </p>
            )}

            {unconfirmed ? (
                <button
                    onClick={() => {
                        setError(null);
                        setBusy(true);
                        confirmBooking(unconfirmed).finally(() => setBusy(false));
                    }}
                    disabled={busy}
                    className="mt-4 w-full rounded-lg bg-cta py-3 font-semibold text-cta-text hover:brightness-110 disabled:opacity-60"
                >
                    {busy ? "Confirming..." : "Retry confirming my booking"}
                </button>
            ) : (
                <>
                <button
                    onClick={pay}
                    disabled={!canPay}
                    className="mt-4 w-full rounded-lg bg-cta py-3 font-semibold text-cta-text hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:hover:brightness-100"
                >
                    {busy ? "Processing..." : `Pay ${formatINR(totalFare())}`}
                </button>
                {selectedSeats.length > 0 && !namesComplete && (
                    <p className="mt-2 text-xs text-slate-500">Enter a name for every passenger to continue.</p>
                )}
                </>
            )}
            <p className="mt-3 text-center text-xs text-slate-500">Test mode: pay with UPI ID success@razorpay, or the test card 5267 3181 8797 5449 with any future expiry and CVV.</p>
        </aside>
    );
}