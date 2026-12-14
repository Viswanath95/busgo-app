import { create } from "zustand";
import { MAX_PASSENGERS } from "../lib/constants";

export interface SelectedSeat {
    seatId: string;
    seatNumber: string;
    fare: number;
    passengerName: string;
}

interface SeatState {
    scheduleId: string | null;
    selectedSeats: SelectedSeat[];
    setSchedule: (scheduleId: string) => void;
    addSeat: (seat: Omit<SelectedSeat, "PassengerName">) => boolean;
    removeSeat: (seatId: string) => void;
    updatePassengerName: (seatId: string, name: string) => void;
    totalFare: () => number;
    isSelected: (seatId: string) => boolean;
    clearSelection: () => void;
}

// Not persisted on purpose: seat locks expire after 10 minutes, so a saved selection would go stale.
export const useSeatStore = create<SeatState>()((set, get) => ({
    scheduleId: null,
    selectedSeats: [],

    // Switching to another bus starts with a clean selection
    setSchedule: (scheduleId) => 
        set((state) => (state.scheduleId === scheduleId ? state : { scheduleId, selectedSeats : [] })),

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

    updatePassengerName: (seatId, name) => 
        set((state) => ({
            selectedSeats: state.selectedSeats.map((s) => (s.seatId === seatId ? { ...s, passengerName: name} :  s)),
        })),

    totalFare: () => get().selectedSeats.reduce((sum, s) => sum + s.fare, 0),
    isSelected: (seatId) => get().selectedSeats.some((s) => s.seatId === seatId),
    clearSelection: () => set({ selectedSeats: [] }),
}));