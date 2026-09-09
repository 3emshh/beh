import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  // Routes outside [locale] (e.g. /admin, phase 4) have no request locale:
  // fall back to the default (French).
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    // Pin every date next-intl formats to Algerian local time (UTC+1, no DST).
    // Without it the server would format in the host's zone and the browser in
    // the visitor's, so a pickup deadline rendered on the server could differ
    // by hours from the same deadline re-rendered on the client. The shop is in
    // Bab Ezzouar; its opening hours and its 48-hour deadline are Algiers time.
    timeZone: "Africa/Algiers",
  };
});
