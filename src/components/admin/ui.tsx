/**
 * The two shared admin building blocks. Deliberately tiny and unopinionated:
 * the orders board and the figures page each own their real UI, these only fix
 * the page frame and the look of a single number so the two pages match.
 *
 * Server components (no "use client"), so they can be rendered from an async
 * page without a client boundary.
 */

/**
 * One admin screen: a heading and its content, one column, phone width first.
 * Horizontal padding lives here so every admin page has the same gutters at
 * 320px. The bottom breathing room for the fixed nav is in the layout.
 */
export function AdminPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="mx-auto w-full max-w-screen-sm px-4 py-5">
      <h1 className="text-2xl font-semibold tracking-tight text-charcoal">{title}</h1>
      <div className="mt-5">{children}</div>
    </div>
  );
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
    <div className="rounded-card border border-sand bg-cream-deep/60 px-4 py-4">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-charcoal">
        {value}
      </p>
      {caption ? <p className="mt-2 text-xs leading-relaxed text-muted">{caption}</p> : null}
    </div>
  );
}
