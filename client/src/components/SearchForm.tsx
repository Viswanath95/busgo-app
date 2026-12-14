import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { CITIES } from "../lib/constants";
import { todayISO } from "../lib/format";
import { searchSchema, type SearchValues } from "../lib/schemas";
import { useSearchStore } from "../stores/searchStore";
import FormField, { inputClass } from "./FormField";
import PassengerStepper from "./PassengerStepper";

interface SearchFormProps {
    // The results page passes the values from its URL; the home page leaves this out
    // and the form starts from what the store remembers. They are plain strings because
    // anyone can type anything into a URL, so we check them before using them.
    defaults?: { from?: string; to?: string; date?: string; passengers?: number};
}

function isCity(value: string | undefined): value is (typeof CITIES)[number] {
    return CITIES.some((c) => c === value);
}

export default function SearchForm({ defaults }: SearchFormProps) {
    const navigate = useNavigate();
    const saved = useSearchStore();

    const {
        register,
        control,
        handleSubmit,
        getValues,
        setValue,
        formState: { errors },
    } = useForm<SearchValues>({
        resolver: zodResolver(searchSchema),
        defaultValues: {
            from: isCity(defaults?.from) ? defaults.from : isCity(saved?.from) ? saved.from : "Chennai",
            to: isCity(defaults?.to)? defaults.to: isCity(saved?.to) ? saved.to : "Bangalore",
            // a remembered date from yesterday would be invalid, so fall back to today
            date: (() => {
                const d = defaults?.date ?? saved.date;
                return d >= todayISO() ? d : todayISO();
            })(),
            passengers: defaults?.passengers ?? saved.passengers,
        },
    });

    const onSubmit = (values: SearchValues) => {
        saved.setSearch(values); // remember the form for next time
        const params = new URLSearchParams({
            from: values.from,
            to: values.to,
            date: values.date,
            passengers: String(values.passengers),
        });
        navigate(`/search?${params.toString()}`);
    };

    const swapCities = () => {
        const { from, to } = getValues();
        setValue("from", to);
        setValue("to", from);
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-2xl bg-white p-4 shadow-lg sm:p-6">
            <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr]">
                <FormField label="From" htmlFor="from" error={errors.from?.message}>
                    <select id="from" className={inputClass} {...register("from")}>
                        {CITIES.map((city) => (
                            <option key={city} value={city}>
                                {city}
                            </option>
                        ))}
                    </select>
                </FormField>

                <button
                    type="button"
                    onClick={swapCities}
                    aria-label="Swap from and to"
                    className="self-end rounded-lg border border-slate-300 px-3 py-2.5 text-slate-600 hover:bg-slate-50 max-md:justify-self-start"
                >
                    ⇄
                </button>

                <FormField label="To" htmlFor="to" error={errors.to?.message}>
                    <select id="to" className={inputClass} {...register("to")}>
                        {CITIES.map((city) => (
                            <option key={city} value={city}>
                                {city}
                            </option>
                        ))}
                    </select>
                </FormField>
            </div>

            <div className="mt-4 grid items-end gap-4 sm:grid-cols-2 md:grid-cols-[1fr_auto_auto]">
                <FormField label="Travel date" htmlFor="date" error={errors.date?.message}>
                    <input id="date" type="date" min={todayISO()} className={inputClass} {...register("date")} />
                </FormField>

                <div>
                    <span className="mb-1 block text-sm font-medium text-slate-700">Passengers</span>
                    <Controller 
                        control={control}
                        name="passengers"
                        render={({ field }) => <PassengerStepper value={field.value} onChange={field.onChange} />}
                    />
                </div>

                <button
                    type="submit"
                    className="rounded-lg bg-cta px-6 py-2.5 font-semibold text-cta-text transition hover:brightness-110 sm:col-span-2 md:col-span-1"
                >
                    Search buses
                </button>
            </div>
        </form>
    );
}