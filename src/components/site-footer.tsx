import { getTranslations } from "next-intl/server";
import { BrandName } from "@/components/brand-name";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const tCommon = await getTranslations("common");
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-sand bg-cream-deep">
      <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        {/* Latin brand, then the subtitle in the page language: on /ar the name
            is not translated, the subtitle says what the shop sells instead. */}
        <div className="text-start">
          <p className="font-semibold tracking-tight rtl:tracking-normal">
            <BrandName>{tCommon("brand")}</BrandName>
          </p>
          <p className="mt-1 text-sm text-charcoal-soft">
            {tCommon("brandSubtitle")}
          </p>
        </div>

        <div className="mt-8 grid gap-8 text-sm sm:grid-cols-3">
          <div>
            <h2 className="font-semibold">{t("storeHeading")}</h2>
            <address className="mt-2 not-italic leading-relaxed text-charcoal-soft">
              <span className="block">{t("addressLine1")}</span>
              <span className="block">{t("addressLine2")}</span>
            </address>
          </div>
          <div>
            <h2 className="font-semibold">{t("hoursHeading")}</h2>
            <p className="mt-2 text-charcoal-soft">{t("hours")}</p>
          </div>
          <div>
            <h2 className="font-semibold">{t("contactHeading")}</h2>
            {/* No dir="ltr" isolate yet: `footer.phone` is still a sentence
                saying the number is to be confirmed, and forcing LTR on an
                Arabic sentence misplaces its punctuation. When the owner gives
                the real number this becomes <bdi dir="ltr"> inside a `tel:`
                link, because a bare number always reads left-to-right, /ar
                included. */}
            <p className="mt-2 text-charcoal-soft">{t("phone")}</p>
            {/* The only entry point to the order lookup. A customer who has her
                number on paper (or in a WhatsApp message) has nowhere else to
                type it: the confirmation page promises she can come back with
                the number plus her phone, and this is where she starts. */}
            <p className="mt-2">
              <Link
                href="/commande"
                className="underline underline-offset-4 hover:text-accent-deep"
              >
                {t("findOrder")}
              </Link>
            </p>
          </div>
        </div>
      </div>
      <div className="border-t border-sand">
        <p className="mx-auto w-full max-w-5xl px-4 py-4 text-sm text-muted sm:px-6">
          {t.rich("copyright", {
            year,
            brand: (chunks) => <BrandName>{chunks}</BrandName>,
          })}
        </p>
      </div>
    </footer>
  );
}
