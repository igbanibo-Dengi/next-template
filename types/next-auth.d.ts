import type { JWT as DefaultJWT } from "next-auth/jwt"
import type { User as DefaultUser } from "next-auth"

declare module "next-auth" {
    interface User extends DefaultUser {
        role: "user" | "admin"
        emailVerified: Date | null
    }
}

declare module "next-auth/jwt" {
    interface JWT extends DefaultJWT {
        id: string
        role: "user" | "admin"
    }
}

declare module "@auth/core/adapters" {
    interface AdapterUser {
        role: "user" | "admin"
    }
}
