import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import FormField, { inputClass } from "../components/FormField";
import { api, getErrorMessage } from "../lib/api";
import { registerSchema, type RegisterValues } from "../lib/schemas";
import { useAuthStore } from "../stores/authStore";
import type { AuthResponse } from "../types/api";

export default function Register() {
    const navigate = useNavigate();
    const login = useAuthStore((s) => s.login);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

    const mutation = useMutation({
        mutationFn: async ({ name, email, phone, password }: RegisterValues) => {
            // confirmPassword is only for the form; the server never sees it.
            // An empty phone box is sent as "no phone" instead of an empty string.
            const body = { name, email, password, ...(phone ? { phone } : {}) };
            return (await api.post<AuthResponse>("/auth/register", body)).data;
        },
        // The register response already contains a token, so the user is logged in straight away
        onSuccess: ({ token, user }) => {
            login(token, user);
            navigate("/", { replace: true });
        },
    });

    return (
        <div className="mx-auto max-w-md px-4 py-10">
            <div className="rounded-2xl bg-white p-6 shadow-lg sm:p-8">
                <h1 className="text-2xl font-bold">Create your account</h1>
                <p className="mt-1 text-sm text-slate-600">It takes less than a minute.</p>

                <form onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="mt-6 space-y-4">
                    <FormField label="Full name" htmlFor="name" error={errors.name?.message}>
                        <input id="name" autoComplete="name" className={inputClass} {...register("name")} />
                    </FormField>
                    <FormField label="Email" htmlFor="email" error={errors.email?.message}>
                        <input id="email" type="email" autoComplete="email" className={inputClass} {...register("email")} />
                    </FormField>
                    <FormField label="Phone (optional)" htmlFor="phone" error={errors.phone?.message}>
                        <input id="phone" type="tel" autoComplete="tel" className={inputClass} {...register("phone")} />
                    </FormField>
                    <FormField label="Password" htmlFor="password" error={errors.password?.message}>
                        <input 
                            id="password"
                            type="password"
                            autoComplete="new-password"
                            className={inputClass}
                            {...register("password")}
                        />
                    </FormField>
                    <FormField label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
                        <input 
                            id="confirmPassword"
                            type="password"
                            autoComplete="new-password"
                            className={inputClass}
                            {...register("confirmPassword")}
                        />
                    </FormField>

                    {mutation.isError && (
                        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                            {getErrorMessage(mutation.error)}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={mutation.isPending}
                        className="w-full rounded-lg bg-cta py-2.5 font-semibold text-cta-text hover:brightness-110 disabled:opacity-60"
                    >
                        {mutation.isPending ? "Creating account..." : "Sign up"} 
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-600">
                    Already have an account?{" "}
                    <Link to="/login" className="font-semibold text-brand underline">
                        Log in
                    </Link>
                </p>
            </div>
        </div>
    );
}