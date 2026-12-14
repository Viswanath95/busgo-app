import { MAX_PASSENGERS } from "../lib/constants";

interface PassengerStepperProps {
    value: number;
    onChange: (value: number) => void;
}

export default function PassengerStepper({ value, onChange }: PassengerStepperProps) {
    const buttonClass =
        "flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

    return (
        <div className="flex items-center gap-3">
            <button
                type="button"
                aria-label="Fewer passengers"
                className={buttonClass}
                disabled={value <= 1}
                onClick={() => onChange(value - 1)}
            >
                -
            </button>
            <span className="w-6 text-center text-base font-semibold" aria-live="polite">
                {value}
            </span>
            <button
                type="button"
                aria-label="More passengers"
                className={buttonClass}
                disabled={value >= MAX_PASSENGERS}
                onClick={() => onChange(value + 1)}
            >
                +
            </button>
        </div>
    );
}