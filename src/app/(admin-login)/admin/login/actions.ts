"use server";

/**
 * The one login action. No registration, no reset, no "forgot password":
 * there is a single account and the way to change it is
 * `npm run admin:password` plus an edit to .env.local.
 */
import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn } from "@/auth";
import { LOGIN_THROTTLED_CODE } from "@/auth.config";
import { isAdminConfigured } from "@/lib/admin/auth";

export type LoginState = { error: "invalid" | "notConfigured" | "throttled" } | null;

const schema = z.object({
  username: z.string().min(1).max(200),
  password: z.string().min(1).max(1024),
});

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  if (!(await isAdminConfigured())) return { error: "notConfigured" };

  const parsed = schema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });
  // One generic answer for every failure, including an empty field: the form
  // must never tell an attacker whether the identifier exists.
  if (!parsed.success) return { error: "invalid" };

  try {
    await signIn("credentials", { ...parsed.data, redirectTo: "/admin" });
  } catch (error) {
    // On SUCCESS signIn throws Next's NEXT_REDIRECT, which is NOT an AuthError.
    // Catching only AuthError and rethrowing the rest is what lets the redirect
    // escape this try/catch and actually navigate to /admin.
    if (error instanceof AuthError) {
      // The brake shed this attempt without ever checking the password, so she
      // must not be told the password was wrong. Everything else stays one
      // generic answer.
      const code = (error as { code?: unknown }).code;
      if (code === LOGIN_THROTTLED_CODE) return { error: "throttled" };
      return { error: "invalid" };
    }
    throw error;
  }

  // Unreachable in practice (signIn redirects), but the type must be honest.
  return null;
}
