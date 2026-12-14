import { z } from "zod";
import { CITIES, MAX_PASSENGERS } from "./constants";
import { todayISO } from "./format";

// Same rules as the server's Zod schemas, so users get instant feedback before any request is sent.
export const loginSchema = z.object({
    email: z.string().email("Enter a vaild email address"),
    password: z.string().min(1, "Password is required"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z
    .object({
        name: z.string().min(2, "Name must be atleast 2 characters"),
        email: z.string().email("Enter a valid email address"),
        phone: z.string().optional(),
        password: z.string().min(6, "Password must be at least 6 characters"),
        confirmPassword: z.string().min(1, "Please confirm your password"),
    })
    .refine((v) => v.password === v.confirmPassword, {
        message: "Passwords do not match",
        path: ["confirmPassword"],
    });
export type RegisterValues = z.infer<typeof registerSchema>;

export const searchSchema = z
    .object({
        from: z.enum(CITIES, { message: "Choose where are you leaving from" }),
        to: z.enum(CITIES, { message: "Choose your destination" }),
        date: z.string().min(1, "Pick a travel date"),
        passengers: z.number().int().min(1).max(MAX_PASSENGERS),
    })
    .refine((v) => v.from !== v.to, { message: "From and To must be different", path: ["to"] })
    .refine((v) => v.date >= todayISO(), { message: "Date cannot be in the past", path: ["date"] });
export type SearchValues = z.infer<typeof searchSchema>;