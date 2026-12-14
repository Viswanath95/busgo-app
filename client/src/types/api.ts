// Mirrors the shapes returned by the Express API (server/src/types/api.ts).
export type BusType = "SEATER" | "SLEEPER" | "AC_SLEEPER";
export type Role = "USER" | "ADMIN";
export type TimeOfDay = "morning" | "afternoon" | "night";

export interface AuthUser {
    id: string;
    name: string;
    email: string;
    role: Role;
}

export interface AuthResponse {
    token: string;
    user: AuthUser;
}

export interface ScheduleSearchResult {
    id: string;
    departureTime: string; // ISO string
    arrivalTime: string;
    baseFare: number;
    route: { id: string; from: string; to: string; distanceKm: number };
    bus: { id: string; name: string; type: BusType; totalSeats: number };
}

export interface SearchResponse {
    results: ScheduleSearchResult[];
    count: number;
}