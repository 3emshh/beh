import Link from "next/link";

/**
 * Her initial, the way into Réglages (ronde 6, Comptoir; the NHS App puts the
 * settings behind the profile in the same way). No "use client": the layout,
 * the sidebar and the server-rendered screens all use it.
 */

export const SETTINGS_PATH = "/admin/reglages";

/** The first letter of the user name she signs in with, as a capital. */
export function initialOf(username: string | null | undefined): string {
  const first = Array.from((username ?? "").trim())[0];
  return first ? first.toLocaleUpperCase("fr") : "?";
}

/** The circle. Decorative: the link around it carries the name. */
export function InitialMark({ initial, className = "size-10" }: { initial: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-ligne bg-chaux-ombree font-semibold text-encre ${className}`}
    >
      {initial}
    </span>
  );
}

/** Top right of a main screen on a phone: the circle as a link to Réglages. */
export function SettingsLink({ initial, label }: { initial: string; label: string }) {
  return (
    <Link
      href={SETTINGS_PATH}
      aria-label={label}
      className="tap inline-flex shrink-0 items-center justify-center rounded-full"
    >
      <InitialMark initial={initial} />
    </Link>
  );
}
