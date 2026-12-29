// Loads Razorpay's checkout.js on demand and wraps the popup in a Promise.

export interface RazorpaySuccess {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
}

interface CheckoutOptions {
    key: string;
    amount: number;
    currency: string;
    order_id: string;
    name: string;
    description?: string;
    prefill?: { name?: string, email?: string };
    theme?: { color?: string};
}

interface RazorpayInstance {
    open: () => void;
    on: (event: "payment.failed", callback: (response: { error: { description: string } }) => void) => void;
}

declare global {
    interface Window {
        Razorpay?: new (
            options: CheckoutOptions & {
                handler: (response: RazorpaySuccess) => void;
                modal?: { ondismiss?: () => void };
            }
        ) => RazorpayInstance;
    }
}

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";
let scriptPromise: Promise<void> | null = null;

function loadScript(): Promise<void> {
    if(window.Razorpay) return Promise.resolve();
    scriptPromise ??= new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = SCRIPT_URL;
        script.onload = () => resolve();
        script.onerror = () => {
            scriptPromise = null; // allow another attempt later
            reject(new Error("Could not load the payment window. Check your internet connection."));
        };
        document.body.appendChild(script);
    });
    return scriptPromise;
}

// Thrown when the user closes the popup without paying
export class PaymentCancelledError extends Error {}

export async function openCheckout(options: CheckoutOptions): Promise<RazorpaySuccess> {
    await loadScript();
    const Razorpay = window.Razorpay;
    if(!Razorpay) throw new Error("Payment window is not available.");

    return new Promise<RazorpaySuccess>((resolve, reject) => {
        const checkout = new Razorpay({
            ...options,
            handler: resolve, // called after a successful payment
            modal: { ondismiss: () => reject(new PaymentCancelledError("Payment cancelled")) },
        });
        checkout.on("payment.failed", (response) => reject(new Error(response.error.description)));
        checkout.open();
    });
}



