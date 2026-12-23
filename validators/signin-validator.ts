import { z } from "zod";

export const SigninSchema = z.object({
    email: z
        .string()
        .min(1, "Please enter your email.")
        .pipe(z.email("Invalid Email Format")),
    password: z.string().min(1, "Please enter your password."),
});

export type SigninInput = z.infer<typeof SigninSchema>;
