import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { MAX_PASSENGERS } from "../lib/constants";
import type { ScheduleSearchResult } from "../types/api";

export interface SelectedSeat {
    seatId: string;
    seatNumber: string;
    fare: number;
    passengerName: string;
    lockExpiresAt: number; // ms timestamp when the server-side lock runs out
}

interface SeatState {
    schedule: ScheduleSearchResult | null;
    selectedSeats: SelectedSeat[];
    setSchedule: (schedule: ScheduleSearchResult) => void;
    addSeat: (seat: Omit<SelectedSeat, "passengerName">) => boolean;
    removeSeat: (seatId: string) => void;
    removeExpired: () => SelectedSeat[];
    updatePassengerName: (seatId: string, name: string) => void;
    extendAll: (lockExpiresAt: number) => void;
    totalFare: () => number;
    isSelected: (seatId: string) => boolean;
    clearSelection: () => void;
}

// Saved in sessionStorage (cleared when the tab closes) so a page refresh in the middle of
// booking doesn't lose the seats you are holding. Seats whose lock has already run out are
// dropped when the page loads.
export const useSeatStore = create<SeatState>()(
    persist(
    (set, get) => ({
    schedule: null,
    selectedSeats: [],

    // Choosing a different bus starts with a clean selection
    setSchedule: (schedule) => 
        set((state) => (state.schedule?.id === schedule.id ? state : { schedule, selectedSeats : [] })),

    // Returns false when the seat can't be added (already picked, or the 6-seat limit is reached)
    addSeat: (seat) => {
        const { selectedSeats } = get();
        if(selectedSeats.length >= MAX_PASSENGERS || selectedSeats.some((s) => s.seatId === seat.seatId)) {
            return false;
        }
        set({ selectedSeats: [...selectedSeats, { ...seat, passengerName: "" }] });
        return true;
    },

    removeSeat: (seatId) => set((state) => ({ selectedSeats: state.selectedSeats.filter((s) => s.seatId !== seatId) })),

    // Drops seats whose lock has run out and returns them, so the caller can tell the server
    removeExpired: () => {
        const now = Date.now();
        const { selectedSeats } = get();
        const expired = selectedSeats.filter((s) => s.lockExpiresAt <= now);
        if(expired.length > 0) set({ selectedSeats: selectedSeats.filter((s) => s.lockExpiresAt > now) });
        return expired;
    },

    updatePassengerName: (seatId, name) => 
        set((state) => ({
            selectedSeats: state.selectedSeats.map((s) => (s.seatId === seatId ? { ...s, passengerName: name} :  s)),
        })),

    // create-order extends every lock on the server, so the countdown must move too
    extendAll: (lockExpiresAt) => 
        set((state) => ({ selectedSeats: state.selectedSeats.map((s) => ({ ...s, lockExpiresAt })) })),

    totalFare: () => get().selectedSeats.reduce((sum, s) => sum + s.fare, 0),
    isSelected: (seatId) => get().selectedSeats.some((s) => s.seatId === seatId),
    clearSelection: () => set({ selectedSeats: [] }),
}),
{
    name: "busgo-seats",
    storage: createJSONStorage(() => sessionStorage),
    partialize: (state) => ({ schedule: state.schedule, selectedSeats: state.selectedSeats }),
    merge: (persisted, current) => {
        const saved = persisted as Partial<Pick<SeatState, "schedule" | "selectedSeats">> | undefined;
        return {
            ...current,
            schedule: saved?.schedule ?? null,
            selectedSeats: (saved?.selectedSeats ?? []).filter((s) => s.lockExpiresAt > Date.now()), 
        };
    },
  }
 )
);