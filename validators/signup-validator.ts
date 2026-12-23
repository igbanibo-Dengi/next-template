import { z } from "zod";

export const SignupSchema = z
    .object({
        name: z
            .string()
            .min(6, "Your name must have 6 characters or more.")
            .or(z.literal(""))
            .optional(),
        email: z
            .string()
            .min(1, "Please enter your email.")
            .pipe(z.email("Invalid Email Format")),
        password: z
            .string()
            .min(1, "Please enter your password.")
            .min(6, "Your password must have 6 characters or more."),
        confirmPassword: z
            .string()
            .min(1, "Please confirm your password."),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: "Passwords do not match.",
        path: ["confirmPassword"],
    });

export type SignupInput = z.infer<typeof SignupSchema>;
