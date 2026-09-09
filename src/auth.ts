/**
 * The Auth.js v5 singleton. Everything auth-related in the app comes from here:
 *
 *   auth()      read the session (server components, route handlers)
 *   signIn()    the login server action
 *   signOut()   the sign-out button
 *   handlers    the /api/auth/[...nextauth] route
 *
 * Importing this module is side-effect-free with respect to configuration:
 * `NextAuth()` does not read AUTH_SECRET until a request is handled, and
 * `src/auth.config.ts` reads the environment only inside functions. Calling
 * `auth()` WITHOUT a secret does throw, which is why every caller goes through
 * `isAdminConfigured()` in `src/lib/admin/auth.ts` first.
 */
import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
