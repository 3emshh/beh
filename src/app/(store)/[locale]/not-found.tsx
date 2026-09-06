import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function NotFoundPage() {
  const t = useTranslations("notFound");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">
        {t("title")}
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-charcoal-soft">
        {t("description")}
      </p>
      <Link
        href="/"
        className="tap mt-8 inline-flex items-center rounded-full bg-charcoal px-6 font-semibold text-cream transition-colors hover:bg-charcoal-soft"
      >
        {t("backHome")}
      </Link>
    </div>
  );
}
