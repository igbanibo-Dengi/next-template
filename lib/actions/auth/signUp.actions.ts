'use server'

import { z } from 'zod'
import { SignupSchema } from "@/validators/signup-validator"
import bcrypt from 'bcrypt'
import db from '@/database/drizzle'
import { lower, users } from '@/database/drizzle/schema'
import { eq } from 'drizzle-orm'
import { USER_ROLES } from '@/lib/constants'
import { findAdminUserEmailAddresses } from '@/resources/admin-user-email-address-queries'
import { createVerificationTokenAction } from '../admin/create-verification-token-action'
import { headers } from 'next/headers'
import { checkRateLimit } from '@/lib/ratelimit'
import { workflowClient } from '@/lib/workflow'
import { getBaseUrl } from '@/lib/base-url'

type Res =
    | { success: true, redirectTo?: string }
    | { success: false; error: Record<string, string[] | undefined>; statusCode: 400, redirectTo?: string }
    | { success: false; error: string; statusCode: 409 | 500, redirectTo?: string }

// Create a fresh verification token and queue the onboarding email workflow.
// Email problems must not fail signup, for example when QStash is not
// configured or cannot reach localhost.
const sendVerificationEmail = async (email: string, name: string | undefined) => {
    const verificationToken = await createVerificationTokenAction(email);
    const productionUrl = await getBaseUrl();

    try {
        await workflowClient.trigger({
            url: `${productionUrl}/api/workflows/onboarding`,
            body: {
                email,
                name: name ?? "",
                token: verificationToken.token,
                productionUrl,
            },
        });
    } catch (err) {
        console.error("Failed to start onboarding workflow", err);
    }
};

export async function signUpAction(values: unknown): Promise<Res> {
    const parsedValues = SignupSchema.safeParse(values);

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
            statusCode: 409,
        }
    }

    if (!parsedValues.success) {
        return { success: false, error: z.flattenError(parsedValues.error).fieldErrors, statusCode: 400 }
    }
    const { email, password } = parsedValues.data;
    const name = parsedValues.data.name || undefined;

    // Case-insensitive email handling in PostgreSQL with Drizzle
    try {
        const existingUser = await db
            .select({ id: users.id, email: users.email, emailVerified: users.emailVerified })
            .from(users)
            .where(eq(lower(users.email), email.toLowerCase()))
            .then(res => res[0] ?? null);

        if (existingUser?.id) {
            if (!existingUser.emailVerified) {
                // send verification email
                await sendVerificationEmail(existingUser.email, name);

                return {
                    success: false,
                    error: "User exists, but is not verified. Verification link resent. Check your email",
                    statusCode: 409
                }
            } else {
                return { success: false, error: "A user with this email already exists", statusCode: 409 }
            }
        }
    } catch (err) {
        console.error(err);
        return { success: false, error: "Internal Server Error", statusCode: 500 };
    }


    try {
        // Hash password with bcrypt
        const hashedPassword = await bcrypt.hash(password, 10);

        const adminEmails = await findAdminUserEmailAddresses();
        const isAdmin = adminEmails.includes(email.toLowerCase());


        //Save user to database
        const newUser = await db
            .insert(users)
            .values({
                name,
                email,
                password: hashedPassword,
                role: isAdmin ? USER_ROLES.ADMIN : USER_ROLES.USER
            })
            .returning({ id: users.id, email: users.email, emailVerified: users.emailVerified })
            .then((res) => res[0])

        // send verification email
        await sendVerificationEmail(newUser.email, name);

        return { success: true }

    } catch (err) {
        console.error(err)
        return { success: false, error: "Internal Server Error", statusCode: 500 }
    }
}