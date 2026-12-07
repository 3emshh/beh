/**
 * The two shared admin building blocks. Deliberately tiny and unopinionated:
 * the orders board and the figures page each own their real UI, these only fix
 * the page frame and the look of a single number so the two pages match.
 *
 * Server components (no "use client"), so they can be rendered from an async
 * page without a client boundary.
 */
import { getTranslations } from "next-intl/server";
import { SettingsLink, initialOf } from "@/components/admin/initial";
import { getAdminSession } from "@/lib/admin/auth";

/**
 * One admin screen: a heading and its content, one column, phone width first.
 * Horizontal padding lives here so every admin page has the same gutters at
 * 320px. The bottom breathing room for the fixed nav is in the layout.
 *
 * `main` marks the four screens of the tab bar: on a phone they carry her
 * initial top right, the way into Réglages (ronde 6). From 1024 px Réglages
 * is at the foot of the sidebar instead.
 */
export function AdminPage({
  title,
  main = false,
  children,
}: {
  title: string;
  main?: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    // From 1024 px the column stands against the sidebar, not in the middle:
    // the detail of an order comes to its right in ronde 8.
    <div className="mx-auto w-full max-w-screen-sm px-4 py-5 lg:mx-0 lg:px-8 lg:py-8">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3">
        <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight text-encre">{title}</h1>
        {main ? (
          <span className="lg:hidden">
            <ScreenSettingsLink />
          </span>
        ) : null}
      </div>
      <div className="mt-5">{children}</div>
    </div>
  );
}

/** Her initial, read from the session of this request. */
async function ScreenSettingsLink(): Promise<React.JSX.Element> {
  const [session, t] = await Promise.all([getAdminSession(), getTranslations("admin.nav")]);
  return <SettingsLink initial={initialOf(session?.user?.name)} label={t("settings")} />;
}

/**
 * One figure. The value is set large because it is read at arm's length on a
 * phone; the caption exists so the owner knows what the number counts (which
 * statuses, which week) without asking anyone.
 */
export function StatCard({
  label,
  value,
  caption,
}: {
  label: string;
  value: string;
  caption?: string;
}): React.JSX.Element {
  return (
    <div className="rounded-card border border-filet bg-chaux-ombree/60 px-4 py-4">
      <p className="text-sm font-medium text-pierre">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-encre">
        {value}
      </p>
      {caption ? <p className="mt-2 text-xs leading-relaxed text-pierre">{caption}</p> : null}
    </div>
  );
}
