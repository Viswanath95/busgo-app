import { api } from "./api";

// The ticket endpoint needs the login token, so a plain <a href> would not work.
// We fetch the PDF with Axios (which adds the token), then save it from memory.
export async function downloadTicketFile(bookingId: string, pnr: string | null) {
    const response = await api.get<Blob>(`/bookings/${bookingId}/ticket/file`, { responseType: "blob" });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = `BusGo-${pnr ?? bookingId}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}