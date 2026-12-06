import { getTranslations } from "next-intl/server";
import { BrandName } from "@/components/brand-name";
import { ShopDetail, ShopPhoneLine } from "@/components/shop-detail";
import { Link } from "@/i18n/navigation";
import { SHOP } from "@/lib/shop-info";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const tCommon = await getTranslations("common");
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-filet bg-chaux-ombree">
      <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        {/* Latin brand, then the subtitle in the page language: on /ar the name
            is not translated, the subtitle says what the shop sells instead. */}
        <div className="text-start">
          <p className="font-semibold tracking-tight rtl:tracking-normal">
            <BrandName>{tCommon("brand")}</BrandName>
          </p>
          <p className="mt-1 text-sm text-pierre">
            {tCommon("brandSubtitle")}
          </p>
        </div>

        <div className="mt-8 grid gap-8 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <h2 className="font-semibold">{t("storeHeading")}</h2>
            <address className="mt-2 not-italic leading-relaxed text-pierre">
              <span className="block">{t("addressLine1")}</span>
              <span className="block">{t("addressLine2")}</span>
            </address>
          </div>
          <div>
            <h2 className="font-semibold">{t("hoursHeading")}</h2>
            <ShopDetail className="mt-2" value={SHOP.openingHours} />
          </div>
          <div>
            <h2 className="font-semibold">{t("contactHeading")}</h2>
            {/* Prints "à confirmer" and NO anchor while the number is missing;
                becomes a real `tel:` link the moment one lands in
                src/lib/shop-info.ts. */}
            <ShopPhoneLine
              className="mt-2"
              label={t("phoneLabel")}
              value={SHOP.phone}
              kind="tel"
            />
            {/* The only entry point to the order lookup. A customer who has her
                number on paper (or in a WhatsApp message) has nowhere else to
                type it: the confirmation page promises she can come back with
                the number plus her phone, and this is where she starts. */}
            <p className="mt-1">
              <Link
                href="/commande"
                className="inline-flex min-h-12 items-center underline underline-offset-4 hover:text-feuille"
              >
                {t("findOrder")}
              </Link>
            </p>
            <div>
            <h2 className="font-semibold">{t("legalHeading")}</h2>
            <ul className="mt-1 text-pierre">
              <li>
                <Link href="/cgv" className="inline-flex min-h-12 items-center underline underline-offset-4 hover:text-feuille">
                  {t("legal.cgv")}
                </Link>
              </li>
              <li>
                <Link href="/retours" className="inline-flex min-h-12 items-center underline underline-offset-4 hover:text-feuille">
                  {t("legal.retours")}
                </Link>
              </li>
              <li>
                <Link href="/confidentialite" className="inline-flex min-h-12 items-center underline underline-offset-4 hover:text-feuille">
                  {t("legal.confidentialite")}
                </Link>
              </li>
            </ul>
          </div>
        </div>
        </div>
      </div>
      <div className="border-t border-filet">
        <p className="mx-auto w-full max-w-5xl px-4 py-4 text-sm text-pierre sm:px-6">
          {t.rich("copyright", {
            year,
            brand: (chunks) => <BrandName>{chunks}</BrandName>,
          })}
        </p>
      </div>
    </footer>
  );
}
