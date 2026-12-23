"use server";

import { findUserByEmail } from "@/resources/user.queries";
import { ForgotPasswordSchema } from "@/validators/forgot-password-validator";
import { z } from "zod";
import { createVerificationTokenAction } from "../admin/create-verification-token-action";
import { sendEmail } from "@/lib/workflow";
import { sendForgotPasswordEmail } from "@/lib/emails/forgotPassword";
import { checkRateLimit } from "@/lib/ratelimit";
import { headers } from "next/headers";
import { getBaseUrl } from "@/lib/base-url";

type Res =
    | { success: true; redirectTo?: string }
    | { success: false; error: Record<string, string[] | undefined>; statusCode: 400; redirectTo?: string }
    | { success: false; error: string; statusCode: 401 | 429 | 500; redirectTo?: string };

export async function forgotPasswordAction(values: unknown): Promise<Res> {
    const ip = (await headers()).get("x-forwarded-for") || "127.0.0.1";
    const rateLimit = await checkRateLimit(ip);

    if (rateLimit === "error") {
        return { success: false, error: "Internal Server Error", statusCode: 500 };
    }

    if (rateLimit === "limited") {
        return {
            success: false,
            redirectTo: "/too-fast",
            error: "Too many requests",
            statusCode: 429,
        };
    }

    const parsedValues = ForgotPasswordSchema.safeParse(values);

    if (!parsedValues.success) {
        return { success: false, error: z.flattenError(parsedValues.error).fieldErrors, statusCode: 400 };
    }

    const email = parsedValues.data.email;

    try {
        const existingUser = await findUserByEmail(email);

        // False positive for unknown users and OAuth-only accounts: do not
        // reveal that the email exists or how the account was created.
        if (!existingUser?.id || !existingUser.password) {
            return { success: true };
        }

        try {
            const verificationToken = await createVerificationTokenAction(
                existingUser.email,
            );

            const token = verificationToken.token;
            const baseUrl = await getBaseUrl();

            await sendEmail({
                email,
                subject: "Reset your password",
                message: sendForgotPasswordEmail(token, baseUrl),
            });
        } catch (err) {
            // Return the same success reply as for unknown emails, so the
            // response does not reveal that the account exists.
            console.error("Failed to send password reset email", err);
        }

        return { success: true };
    } catch (err) {
        console.error(err);
        return { success: false, error: "Internal Server Error", statusCode: 500 };
    }
}