import axios from "axios";
import { useAuthStore } from "../stores/authStore";

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:5000/api",
});

// Runs before EVERY request: attach the JWT if the user is logged in.
// getState() reads the store outside React components.
api.interceptors.request.use((config) => {
    const token = useAuthStore.getState().token;
    if(token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// Runs on every response: if the server says our token is no longer valid, log out.
// (A wrong password on the login form is also a 401, so auth calls are skipped.)
api.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
        if(axios.isAxiosError(error)) {
            const { token, logout } = useAuthStore.getState();
            const isAuthCall = error.config?.url?.startsWith("/auth/") ?? false;
            if(error.response?.status === 401 && token && !isAuthCall) logout();
        }
        return Promise.reject(error);
    }
);

// Turns any error into a message a user can read. Handles the server's two error shapes:
// { error: "..." } and { error: "Validation failed", details: [{ path, message }] }
export function getErrorMessage(error: unknown): string {
    if(axios.isAxiosError<{ error?: string; details?: { message: string}[] }>(error)) {
        if(!error.response) return "Cannot reach the server. Check that it is running.";
        const data = error.response.data;
        if(data?.details?.length) return data.details.map((d) => d.message).join(". ");
        if(data?.error) return data.error;
    }
    return "Something went wrong. Please try again.";
}