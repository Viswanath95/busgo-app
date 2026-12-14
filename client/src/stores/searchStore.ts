import { create } from "zustand";
import { persist } from "zustand/middleware";
import { todayISO } from "../lib/format";

interface SearchFields {
    from: string;
    to: string;
    date: string; // YYYY-MM-DD
    passengers: number;
}

interface SearchState extends SearchFields {
    setSearch: (fields: Partial<SearchFields>) => void;
}

export const useSearchStore = create<SearchState>()(
    persist(
        (set) => ({
            from: "Chennai",
            to: "Bangalore",
            date: todayISO(),
            passengers: 1,
            setSearch: (fields) => set(fields),
        }),
        {
            name: "busgo-search",
            partialize: ({ from, to, date, passengers }) => ({ from, to, date, passengers }),
        }
    )
);