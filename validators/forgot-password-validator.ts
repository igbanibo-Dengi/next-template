import { z } from "zod";

export const ForgotPasswordSchema = z.object({
    email: z
        .string()
        .min(1, "Please enter your email.")
        .pipe(z.email("The email address is badly formatted.")),
});

export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;
