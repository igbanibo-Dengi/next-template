import db from "@/database/drizzle";
import { verificationTokens } from "@/database/drizzle/schema";
import { VERIFICATION_TOKEN_EXP_MIN } from "@/lib/constants";
import { eq } from "drizzle-orm";

// Internal helper. Do not mark this file with "use server": that would
// expose token creation to any client that can call server actions.
export async function createVerificationTokenAction(
    identifier: (typeof verificationTokens.$inferSelect)["identifier"],
) {
    const expires = new Date(Date.now() + VERIFICATION_TOKEN_EXP_MIN * 60 * 1000);

    // Cryptographically secure, unpredictable token.
    const token = crypto.randomUUID();

    // Remove old tokens for this identifier so only one token is valid.
    await db
        .delete(verificationTokens)
        .where(eq(verificationTokens.identifier, identifier));

    const newVerificationToken = await db
        .insert(verificationTokens)
        .values({ expires, identifier, token })
        .returning({ token: verificationTokens.token })
        .then((res) => res[0]);

    return newVerificationToken;
}
