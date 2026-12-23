"use server";

import { users, verificationTokens } from "@/database/drizzle/schema";
import { findVerificationTokenByToken } from "@/resources/verification-token-queries";
import { ResetPasswordSchema } from "@/validators/reset-password-validator";
import * as v from "valibot";
import bcrypt from 'bcrypt'
// import argon2 from "argon2";
import db from "@/database/drizzle";
import { and, eq } from "drizzle-orm";
import { findUserByEmail } from "@/resources/user.queries";

type Res =
    | { success: true }
    | { success: false; error: v.FlatErrors<undefined>; statusCode: 400 }
    | { success: false; error: string; statusCode: 401 | 500 };

export async function resetPasswordAction(
    email: (typeof users.$inferSelect)["email"],
    token: (typeof verificationTokens.$inferSelect)["token"],
    values: unknown,
): Promise<Res> {
    const parsedValues = v.safeParse(ResetPasswordSchema, values);

    if (!parsedValues.success) {
        const flatErrors = v.flatten(parsedValues.issues);
        return { success: false, error: flatErrors, statusCode: 400 };
    }

    const password = parsedValues.output.password;

    const existingToken = await findVerificationTokenByToken(token);

    if (!existingToken) {
        return {
            success: false,
            error: "Token is invalid",
            statusCode: 401,
        };
    }

    if (new Date(existingToken.expires) < new Date()) {
        return {
            success: false,
            error: "Token is expired",
            statusCode: 401,
        };
    }

    const existingUser = await findUserByEmail(email);

    if (
        !existingUser?.password ||
        existingUser.email !== existingToken.identifier
    ) {
        return {
            success: false,
            error: "Oops, something went wrong",
            statusCode: 401,
        };
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        // One-time token: consume it before changing the password.
        const consumedTokens = await db
            .delete(verificationTokens)
            .where(
                and(
                    eq(verificationTokens.token, token),
                    eq(verificationTokens.identifier, existingUser.email),
                ),
            )
            .returning({ token: verificationTokens.token });

        if (consumedTokens.length === 0) {
            return {
                success: false,
                error: "Token is invalid",
                statusCode: 401,
            };
        }

        await db
            .update(users)
            .set({ password: hashedPassword })
            .where(eq(users.id, existingUser.id));

        return { success: true };
    } catch (err) {
        console.error(err);
        return { success: false, error: "Internal Server Error", statusCode: 500 };
    }
}