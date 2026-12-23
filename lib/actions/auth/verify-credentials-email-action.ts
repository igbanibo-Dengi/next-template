"use server";

import db from "@/database/drizzle";
import { users, verificationTokens } from "@/database/drizzle/schema";
import { findUserByEmail } from "@/resources/user.queries";
import { findVerificationTokenByToken } from "@/resources/verification-token-queries";
import { eq } from "drizzle-orm";

export async function verifyCredentialsEmailAction(
    token: (typeof verificationTokens.$inferSelect)["token"],
) {
    const verificationToken = await findVerificationTokenByToken(token);

    if (!verificationToken) return { success: false };

    if (new Date(verificationToken.expires) < new Date()) {
        return { success: false };
    }

    const existingUser = await findUserByEmail(verificationToken.identifier);

    if (
        existingUser?.id &&
        !existingUser.emailVerified &&
        existingUser.email === verificationToken.identifier
    ) {
        await db
            .update(users)
            .set({ emailVerified: new Date() })
            .where(eq(users.id, existingUser.id));

        // One-time token: delete it so it cannot be used again.
        await db
            .delete(verificationTokens)
            .where(eq(verificationTokens.token, token));

        return { success: true };
    } else {
        return { success: false };
    }
}