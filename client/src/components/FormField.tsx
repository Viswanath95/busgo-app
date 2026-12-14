import type { ReactNode } from "react";

interface FormFieldProps {
    label: string;
    htmlFor: string;
    error?: string | undefined;
    children: ReactNode;
}

// Label + input slot + error message, reused by every form
export default function FormField({ label, htmlFor, error, children }: FormFieldProps) {
    return (
        <div>
            <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-slate-700">
                {label}
            </label>
            {children}
            {error && (
                <p role="alert" className="mt-1 text-sm text-red-600">
                    {error}
                </p>
            )}
        </div>
    );
}

export const inputClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";