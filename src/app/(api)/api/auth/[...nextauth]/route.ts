/**
 * Auth.js endpoint (/api/auth/*): the credentials POST, the CSRF token and the
 * session lookup. `src/middleware.ts` deliberately excludes /api, so next-intl
 * never rewrites these URLs.
 *
 * The `(api)` route group is not cosmetic: with no app/layout.tsx (the
 * storefront and the admin each bring their own root layout), a route folder
 * sitting directly at src/app/ makes `next build` fail to collect
 * src/app/favicon.ico. Inside a group the route is identical - groups do not
 * appear in the URL - and the favicon route still resolves.
 *
 * Node runtime, not edge: the credentials provider runs scrypt from
 * `node:crypto`.
 */
import type { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { adminIsConfigured } from "@/auth.config";

export const runtime = "nodejs";

/**
 * Without AUTH_SECRET, Auth.js throws MissingSecretError deep inside its own
 * handler and every /api/auth/* hit becomes a 500 with a stack trace. A
 * storefront deployed without an admin is a legitimate state, so answer 503
 * once, quietly, instead of filling the logs.
 */
function notConfigured(): Response {
  return Response.json({ error: "admin_not_configured" }, { status: 503 });
}

export async function GET(request: NextRequest): Promise<Response> {
  if (!adminIsConfigured()) return notConfigured();
  return handlers.GET(request);
}

export async function POST(request: NextRequest): Promise<Response> {
  if (!adminIsConfigured()) return notConfigured();
  return handlers.POST(request);
}
