export function todayISO(): string {
      // "en-CA" prints YYYY-MM-DD using the user's LOCAL date (toISOString would use UTC)
      return new Date().toLocaleDateString("en-CA");
}

export function formatTime(iso: string): string {
    return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
}

export function formatDate(isoDate: string): string {
    // isoDate is YYYY-MM-DD; add a time so it isn't shifted by the timezone
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

export function formatDuration(depISO: string, arrISO: string): string {
    const minutes = Math.round((new Date(arrISO).getTime() - new Date(depISO).getTime()) / 60000);
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export function formatINR(amount: number): string {
    return inr.format(amount);
}