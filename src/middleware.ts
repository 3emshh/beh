import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Skip /api, /admin, /ontwerp (design pages of a round, own root layout,
  // no translations), Next internals and any path with a file extension.
  // NOTE: the backslash must be doubled inside the string so the regex
  // receives a literal `\.` (a single "\." in a JS string is just ".").
  matcher: ["/((?!api|admin|ontwerp|_next|_vercel|.*\\..*).*)"],
};
