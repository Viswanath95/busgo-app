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

export type DECK = "LOWER" | "UPPER";
export type SeatStatusValue = "available" | "booked" | "locked";

export interface SeatStatus {
    seatId: string;
    seatNumber: string;
    deck: DECK;
    status: SeatStatusValue;
    lockedByYou?: boolean;
}

export interface LockSeatsResponse {
    seatIds: string[];
    expiresInSeconds: number;
}

export interface CreateOrderResponse {
    orderId: string;
    amount: number; // in paise
    currency: string;
    keyId: string;
    expiresInSeconds: number;
}

export interface VerifyPaymentResponse {
    bookingId: string;
    pnr: string;
}

export interface TicketStatusResponse {
    status: "processing" | "ready";
    downloadUrl?: string;
    message?: string;
}