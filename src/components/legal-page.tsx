/**
 * The shell the three legal pages share.
 *
 * These are pages people open when something has gone wrong, or when they want
 * to know what happens to their phone number. So: real headings, a comfortable
 * measure, and generous spacing — a wall of justified text is how a shop makes
 * its conditions unreadable without technically hiding them.
 *
 * They are deliberately indexable: a customer, and a regulator, should be able
 * to find them.
 */
import { useLocale } from "next-intl";
import type { ReactNode } from "react";
import { formatDate } from "@/lib/dates";
import { labelled } from "@/lib/punctuation";

/**
 * Fixed on purpose. A "last updated" line that follows the clock says nothing;
 * bump this by hand when the text actually changes.
 */
export const LEGAL_LAST_UPDATED = new Date("2026-09-10T00:00:00Z");

export function LegalPage({
  title,
  intro,
  lastUpdatedLabel,
  children,
}: {
  title: string;
  intro: string;
  lastUpdatedLabel: string;
  children: ReactNode;
}) {
  const locale = useLocale();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 text-start sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">
        {title}
      </h1>
      <p className="mt-4 text-lg leading-relaxed text-pierre">{intro}</p>
      <p className="mt-3 text-sm text-pierre">
        {labelled(lastUpdatedLabel, locale)}
        {formatDate(LEGAL_LAST_UPDATED, locale)}
      </p>

      <div className="mt-10 space-y-10">{children}</div>
    </div>
  );
}

export function LegalSection({
  heading,
  children,
}: {
  heading: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="text-xl font-semibold tracking-tight sm:text-2xl rtl:tracking-normal">
        {heading}
      </h2>
      <div className="mt-3 space-y-3 leading-relaxed text-pierre">
        {children}
      </div>
    </section>
  );
}
