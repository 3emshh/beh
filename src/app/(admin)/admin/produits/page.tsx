import type { Metadata } from "next";
// next/link, NOT @/i18n/navigation: /admin is not locale-prefixed.
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ProductListControls } from "@/components/admin/products/list-controls";
import { ProductRow } from "@/components/admin/products/product-row";
import { AdminPage } from "@/components/admin/ui";
import { routing } from "@/i18n/routing";
import { requireAdmin } from "@/lib/admin/auth";
import {
  countAdminProducts,
  listAdminProducts,
  parseKindFilter,
  parseSearch,
} from "@/lib/admin/products";

/**
 * /admin/produits — the catalogue as the owner sees it.
 *
 * One list for both kinds (she thinks "mes produits", not "mes deux tables"),
 * with the kind on every card, searchable by name and filterable by kind. The
 * only two mutations reachable from here are "modifier" (which opens the form
 * matching the product's kind) and the on-sale toggle.
 *
 * Reads the database on every request: a cached list would show her a product she
 * took off sale two minutes ago. `force-dynamic` is also what keeps `next build`
 * working with no PostgreSQL running.
 */
export const dynamic = "force-dynamic";

/** The admin is French-only by decision; it is not locale-prefixed. */
const LOCALE = routing.defaultLocale;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "admin.products" });
  return {
    title: t("title"),
    // Nothing under /admin may ever be indexed.
    robots: { index: false, follow: false },
  };
}

/** First value of a search param: `?q=a&q=b` must not become an array. */
function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The layout guards too, but a layout is a rendering concern, not a security
  // boundary: every admin entry point re-checks.
  await requireAdmin();
  setRequestLocale(LOCALE);

  const params = await searchParams;
  const kind = parseKindFilter(firstParam(params.type));
  const search = parseSearch(firstParam(params.q));
  // `?enregistre=<id>` is the confirmation of a save that just happened. It has
  // to live here and not in the form: the form unmounts on navigation, and a
  // message rendered inside it would go with it.
  const saved = /^\d{1,9}$/.test(firstParam(params.enregistre) ?? "");

  const t = await getTranslations({ locale: LOCALE, namespace: "admin.products" });

  const [items, total] = await Promise.all([
    listAdminProducts({ kind, search }),
    countAdminProducts({ kind, search }),
  ]);

  return (
    <AdminPage title={t("title")}>
      {saved ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-accent-soft px-3 py-2 text-sm font-medium text-charcoal-soft"
        >
          {t("form.saved")}
        </p>
      ) : null}

      <p className="text-sm leading-relaxed text-muted">{t("intro")}</p>

      {/* The two creation routes are separate on purpose: a lot and a piece are
          not one form with a switch. She picks what she is adding first. */}
      <div className="mt-4">
        <h2 className="text-sm font-semibold text-charcoal">{t("new.heading")}</h2>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Link
            href="/admin/produits/nouveau/lot"
            className="tap inline-flex flex-1 items-center justify-center rounded-full bg-accent px-5 py-3 text-base font-semibold text-cream transition-colors hover:bg-accent-deep"
          >
            {t("new.lot")}
          </Link>
          <Link
            href="/admin/produits/nouveau/piece"
            className="tap inline-flex flex-1 items-center justify-center rounded-full border border-sand bg-cream px-5 py-3 text-base font-medium text-charcoal-soft transition-colors hover:bg-cream-deep"
          >
            {t("new.piece")}
          </Link>
        </div>
      </div>

      <ProductListControls kind={kind} search={search} />

      {/* The REAL total for this filter, which can exceed the cards rendered. */}
      {total > 0 ? <p className="mt-3 text-sm text-muted">{t("count", { count: total })}</p> : null}

      {items.length === 0 ? (
        <div className="mt-4 rounded-card bg-cream-deep/60 p-4">
          <h2 className="text-base font-semibold">{t("empty.title")}</h2>
          <p className="mt-1 text-sm text-charcoal-soft">{t("empty.description")}</p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.id}>
              <ProductRow item={item} />
            </li>
          ))}
        </ul>
      )}

      {/* Said once, at the bottom, where she looks for a delete button. */}
      <p className="mt-5 rounded-card border border-sand bg-cream-deep/40 px-4 py-3 text-xs leading-relaxed text-muted">
        {t("deleteNotice")}
      </p>
    </AdminPage>
  );
}
