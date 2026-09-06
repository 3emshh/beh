import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { BrandName } from "@/components/brand-name";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return buildAlternates(locale, "/");
}

function ArrowIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-6 shrink-0 rtl:-scale-x-100"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

type EntranceCardProps = {
  href: "/friperie" | "/pret-a-porter";
  title: string;
  subtitle: string;
  description: string;
  cta: string;
  tone: "friperie" | "piece";
};

function EntranceCard({
  href,
  title,
  subtitle,
  description,
  cta,
  tone,
}: EntranceCardProps) {
  const toneClasses =
    tone === "friperie"
      ? "bg-charcoal text-cream hover:bg-charcoal-soft"
      : "bg-accent-soft text-charcoal hover:bg-sand";

  return (
    <Link
      href={href}
      className={`group flex min-h-52 flex-col justify-between rounded-card p-6 shadow-sm transition-colors sm:min-h-64 sm:p-8 ${toneClasses}`}
    >
      <div>
        <p className="text-sm font-medium uppercase tracking-wide opacity-80 rtl:tracking-normal">
          {subtitle}
        </p>
        <h3 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">
          {title}
        </h3>
        <p className="mt-3 max-w-prose text-base leading-relaxed opacity-90">
          {description}
        </p>
      </div>
      <span className="tap mt-6 inline-flex items-center gap-2 self-start font-semibold">
        {cta}
        <span className="transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1">
          <ArrowIcon />
        </span>
      </span>
    </Link>
  );
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("home");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <section className="text-start">
        <p className="text-sm font-medium uppercase tracking-widest text-accent rtl:tracking-normal">
          {t("eyebrow")}
        </p>
        {/* The shop's name is a claim of origin and is never translated: on
            /ar it stays Latin (isolated by BrandName so the apostrophe does
            not migrate) and the Arabic subtitle below carries the meaning. */}
        <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl rtl:tracking-normal">
          <BrandName>{t("heading")}</BrandName>
        </h1>
        <p className="mt-2 max-w-2xl text-lg font-medium text-charcoal-soft">
          {t("headingSubtitle")}
        </p>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-charcoal-soft">
          {t("pitch")}
        </p>
      </section>

      <section aria-labelledby="entrances-heading" className="mt-10 sm:mt-14">
        <h2 id="entrances-heading" className="sr-only">
          {t("entrances.heading")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
          <EntranceCard
            href="/friperie"
            tone="friperie"
            title={t("entrances.friperie.title")}
            subtitle={t("entrances.friperie.subtitle")}
            description={t("entrances.friperie.description")}
            cta={t("entrances.friperie.cta")}
          />
          <EntranceCard
            href="/pret-a-porter"
            tone="piece"
            title={t("entrances.pretAPorter.title")}
            subtitle={t("entrances.pretAPorter.subtitle")}
            description={t("entrances.pretAPorter.description")}
            cta={t("entrances.pretAPorter.cta")}
          />
        </div>
      </section>

      <section className="mt-8 rounded-card border border-sand bg-cream-deep p-5 sm:mt-10 sm:p-6">
        <ul className="space-y-2 text-base leading-relaxed">
          <li className="flex gap-3">
            <span
              aria-hidden="true"
              className="mt-2 size-2 shrink-0 rounded-full bg-accent"
            />
            <span>{t("reassurance.pickup")}</span>
          </li>
          <li className="flex gap-3">
            <span
              aria-hidden="true"
              className="mt-2 size-2 shrink-0 rounded-full bg-accent"
            />
            <span>{t("reassurance.delivery")}</span>
          </li>
        </ul>
      </section>

      <section aria-labelledby="store-heading" className="mt-12 sm:mt-16">
        <h2 id="store-heading" className="text-2xl font-semibold tracking-tight rtl:tracking-normal">
          {t("store.heading")}
        </h2>
        <address className="mt-3 not-italic leading-relaxed text-charcoal-soft">
          <span className="block font-medium text-charcoal">
            {t("store.floor")}
          </span>
          <span className="block">{t("store.mall")}</span>
          <span className="block">{t("store.city")}</span>
        </address>
        <p className="mt-3 text-muted">{t("store.note")}</p>
      </section>
    </div>
  );
}
