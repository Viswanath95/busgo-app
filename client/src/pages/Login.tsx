import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import FormField, { inputClass } from "../components/FormField";
import { api, getErrorMessage } from "../lib/api";
import { loginSchema, type LoginValues } from "../lib/schemas";
import { useAuthStore } from "../stores/authStore";
import type { AuthResponse } from "../types/api";

export default function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const login = useAuthStore((s) => s.login);
    // ProtectedRoute (later) sends people here with the page they wanted; go back there after login
    const redirectTo = (location.state as { from?: string } | null)?.from ?? "/";

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

    const mutation = useMutation({
        mutationFn: async (values: LoginValues) => (await api.post<AuthResponse>("/auth/login", values)).data,
        onSuccess: ({ token, user }) => {
            login(token, user);
            navigate(redirectTo, { replace: true });
        },
    });

    return (
        <div className="mx-auto max-w-md px-4 py-10">
            <div className="rounded-2xl bg-white p-6 shadow-lg sm:p-8">
                <h1 className="text-2xl font-bold">Welcome back</h1>
                <p className="mt-1 text-sm text-slate-600">Log in to book and manage your tickets.</p>

                <form onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="mt-6 space-y-4">
                    <FormField label="Email" htmlFor="email" error={errors.email?.message}>
                        <input id="email" type="email" autoComplete="email" className={inputClass} {...register("email")} />
                    </FormField>
                    <FormField label="Password" htmlFor="password" error={errors.password?.message}>
                        <input 
                            id="password"
                            type="password"
                            autoComplete="current-password"
                            className={inputClass}
                            {...register("password")}
                        />
                    </FormField>

                    {mutation.isError && (
                        <p role="alert"  className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                            {getErrorMessage(mutation.error)}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={mutation.isPending}
                        className="w-full rounded-lg bg-cta py-2.5 font-semibold text-cta-text hover:brightness-110 disabled:opacity-60"
                    >
                        {mutation.isPending ? "Logging in..." : "Log in"}
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-600">
                    New to BusGo?{" "}
                    <Link to="/register" className="font-semibold text-brand underline">
                        Create an account
                    </Link>
                </p>
            </div>
        </div>
    );
}