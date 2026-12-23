import { z } from "zod";

export const ResetPasswordSchema = z
    .object({
        password: z
            .string()
            .min(1, "Please enter your password.")
            .min(6, "Your password must have 6 characters or more."),
        confirmPassword: z
            .string()
            .min(1, "Please confirm your password."),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: "The two passwords do not match.",
        path: ["confirmPassword"],
    });

export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;
