import NextAuth from "next-auth";
import { cache } from "react";
import Credentials from "next-auth/providers/credentials";
import * as v from "valibot";
import bcrypt from "bcrypt";
import { SigninSchema } from "@/validators/signin-validator";
import { findUserByEmail } from "./resources/user.queries";
import { OAuthAccountAlreadyLinkedError } from "@/lib/custom-errors";
import { authConfig } from "@/auth.config";
import db from "@/database/drizzle";
import { users } from "@/database/drizzle/schema";
import { eq } from "drizzle-orm";

const { providers: authConfigProviders, ...authConfigRest } = authConfig;

const nextAuth = NextAuth({
    ...authConfigRest,
    callbacks: {
        ...authConfigRest.callbacks,
        async jwt({ token, user, trigger }) {
            if (user?.id) { // User is available during sign-in
                token.id = user.id
                if (user.role) token.role = user.role
                return token
            }

            // Read the current role from the database so admin role changes
            // apply without signing in again. After a profile update, also
            // read the name from the database instead of trusting the client.
            if (token.id) {
                const dbUser = await db
                    .select({ role: users.role, name: users.name })
                    .from(users)
                    .where(eq(users.id, token.id))
                    .then((res) => res[0] ?? null)

                if (dbUser) {
                    token.role = dbUser.role
                    if (trigger === "update") token.name = dbUser.name
                }
            }

            return token
        },
    },
    providers: [
        ...authConfigProviders,
        Credentials({
            async authorize(credentials) {
                const parsedCredentials = v.safeParse(SigninSchema, credentials);

                if (parsedCredentials.success) {
                    const { email, password } = parsedCredentials.output;

                    const user = await findUserByEmail(email);
                    if (!user) return null;

                    if (!user.password) throw new OAuthAccountAlreadyLinkedError();

                    // const passwordsMatch = await argon2.verify(user.password, password);
                    // const passwordsMatch = await bcrypt.compareSync(password, user.password);
                    const passwordsMatch = bcrypt.compareSync(password, user.password);

                    if (passwordsMatch) {
                        const { password: _, ...userWithoutPassword } = user;
                        return userWithoutPassword;
                    }
                }

                return null;
            },
        }),
    ],
});

export const { signIn, signOut, handlers } = nextAuth;

// React cache() shares one auth() result across the layout, page, and helpers
// of the same render, so the role query in the jwt callback runs once per
// request. Outside a render (e.g. in a server action) it calls auth() directly.
export const auth = cache(nextAuth.auth);

