import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthUser } from "../types/api";

interface AuthState {
    user: AuthUser | null;
    token: string | null;
    login: (token: string, user: AuthUser) => void;
    logout: () => void;
    isAdmin: () => boolean;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            token: null,
            login: (token, user) => set({ token, user }),
            logout: () => set({ token: null, user: null }),
            isAdmin: () => get().user?.role === "ADMIN",
        }),
        {
            name: "busgo-auth", // localStorage key
            partialize: (state) => ({ token: state.token, user: state.user }), // save data, not functions

        }
    )
);