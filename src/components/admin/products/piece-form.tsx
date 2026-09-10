"use client";

// next/navigation, NOT @/i18n/navigation: /admin lives outside [locale].
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import {
  createPiece,
  updatePiece,
  type PieceFormInput,
  type ProductActionResult,
  type ProductField,
} from "@/lib/admin/product-actions";
import { useProductActionErrorText } from "./error-text";
import { CheckboxField, FormSection, NumberField, TextAreaField, TextField } from "./fields";
import { PhotoUpload } from "./photo-upload";
import { emptyVariantRow, firstDuplicateRow, VariantEditor, type VariantRow } from "./variant-editor";

/**
 * The PIECE form — prêt-à-porter sold by the item.
 *
 * The counterpart of `lot-form.tsx`, and a genuinely different form: brand and
 * category instead of weight and audience, plus the size × colour × stock editor
 * that a lot must never see. It posts to `createPiece` / `updatePiece`, which
 * write brand + category and NULL weight_kg + target_audience.
 *
 * A piece needs at least one variant line: the stock lives on the line, and a
 * piece with no line is a piece no customer can ever put in a basket.
 */

export interface PieceFormValues {
  nameFr: string;
  nameAr: string;
  descriptionFr: string;
  descriptionAr: string;
  /** In DA, as typed. */
  price: string;
  brand: string;
  category: string;
  active: boolean;
  variants: VariantRow[];
  images: string[];
}

/** A brand-new piece: on sale, one blank size / colour line ready to fill. */
export function emptyPieceValues(): PieceFormValues {
  return {
    nameFr: "",
    nameAr: "",
    descriptionFr: "",
    descriptionAr: "",
    price: "",
    brand: "",
    category: "",
    active: true,
    variants: [emptyVariantRow()],
    images: [],
  };
}

export function PieceForm({
  productId,
  initial,
}: {
  /** Absent on the creation route: then the form calls `createPiece`. */
  productId?: number;
  initial?: PieceFormValues;
}) {
  const t = useTranslations("admin.products");
  const tCommon = useTranslations("admin.common");
  const errorText = useProductActionErrorText();
  const router = useRouter();

  const [values, setValues] = useState<PieceFormValues>(initial ?? emptyPieceValues());
  const [fields, setFields] = useState<Partial<Record<ProductField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  // Lifted out of PhotoUpload: saving while a photo is still on its way would
  // post the image list without it and confirm the save anyway.
  const [photoBusy, setPhotoBusy] = useState(false);

  const set = <K extends keyof PieceFormValues>(key: K, value: PieceFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setFields((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key as ProductField];
      return next;
    });
  };

  function submit() {
    setFormError(null);
    setFields({});

    // Refused before the round trip, so she is told on the line she can see.
    // The action checks the same thing again (it must: it is a public endpoint)
    // and PostgreSQL holds the real unique index.
    if (firstDuplicateRow(values.variants) >= 0) return;

    const input: PieceFormInput = {
      nameFr: values.nameFr,
      nameAr: values.nameAr,
      descriptionFr: values.descriptionFr,
      descriptionAr: values.descriptionAr,
      price: values.price,
      brand: values.brand,
      category: values.category,
      active: values.active,
      variants: values.variants,
      images: values.images.map((url) => ({ url })),
    };

    startTransition(async () => {
      let result: ProductActionResult;
      try {
        result =
          productId === undefined ? await createPiece(input) : await updatePiece(productId, input);
      } catch {
        setFormError(errorText("admin.orders.transition.expired"));
        return;
      }

      if (result.ok) {
        router.push(`/admin/produits?enregistre=${result.id}`);
        return;
      }

      const translated: Partial<Record<ProductField, string>> = {};
      for (const [field, key] of Object.entries(result.fields ?? {})) {
        translated[field as ProductField] = errorText(key);
      }
      setFields(translated);
      setFormError(result.fields ? null : errorText(result.error));
    });
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <FormSection title={t("piece.heading")}>
        <TextField
          label={t("form.nameFr")}
          value={values.nameFr}
          onChange={(value) => set("nameFr", value)}
          error={fields.nameFr}
          maxLength={200}
        />
        <TextField
          label={t("form.nameAr")}
          value={values.nameAr}
          onChange={(value) => set("nameAr", value)}
          error={fields.nameAr}
          dir="rtl"
          maxLength={200}
        />
        <p className="mt-2 text-xs leading-relaxed text-muted">{t("form.slugNotice")}</p>
      </FormSection>

      <FormSection title={t("piece.brand")}>
        <TextField
          label={t("piece.brand")}
          value={values.brand}
          onChange={(value) => set("brand", value)}
          error={fields.brand}
          maxLength={100}
        />
        <TextField
          label={t("piece.category")}
          value={values.category}
          onChange={(value) => set("category", value)}
          error={fields.category}
          maxLength={60}
        />
      </FormSection>

      {/* Its own section: the price under a heading reading « Marque » was the
          brand label twice in a row and a mis-filed field. */}
      <FormSection title={t("form.price")}>
        <NumberField
          label={t("form.price")}
          hint={t("form.priceHint")}
          value={values.price}
          onChange={(value) => set("price", value)}
          error={fields.price}
        />
      </FormSection>

      <FormSection title={t("piece.variants")}>
        <VariantEditor
          rows={values.variants}
          onChange={(rows) => set("variants", rows)}
          error={fields.variants}
          disabled={isPending}
        />
      </FormSection>

      <FormSection title={t("form.images")}>
        <PhotoUpload
          urls={values.images}
          onChange={(urls) => set("images", urls)}
          disabled={isPending}
          onBusyChange={setPhotoBusy}
        />
      </FormSection>

      <FormSection title={t("form.active")}>
        <CheckboxField
          label={t("form.active")}
          checked={values.active}
          onChange={(checked) => set("active", checked)}
        />
        <p className="mt-2 text-xs leading-relaxed text-muted">{t("deleteNotice")}</p>
      </FormSection>

      <TextAreaField
        label={t("form.descriptionFr")}
        value={values.descriptionFr}
        onChange={(value) => set("descriptionFr", value)}
        error={fields.descriptionFr}
      />
      <TextAreaField
        label={t("form.descriptionAr")}
        value={values.descriptionAr}
        onChange={(value) => set("descriptionAr", value)}
        error={fields.descriptionAr}
        dir="rtl"
      />

      <div className="mt-6 flex flex-col gap-2">
        <button
          type="submit"
          disabled={isPending || photoBusy}
          className="tap inline-flex w-full items-center justify-center rounded-full bg-accent px-5 py-3 text-base font-semibold text-cream transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:bg-muted"
        >
          {isPending ? t("form.saving") : t("form.save")}
        </button>
        {/* A disabled button with no reason reads as broken. */}
        {photoBusy ? (
          <p className="text-sm leading-relaxed text-muted">{t("upload.waitForPhoto")}</p>
        ) : null}
        <Link
          href="/admin/produits"
          className="tap inline-flex w-full items-center justify-center rounded-full border border-sand bg-cream px-5 py-3 text-base font-medium text-charcoal-soft transition-colors hover:bg-cream-deep"
        >
          {tCommon("cancel")}
        </Link>
      </div>

      <p role="alert" aria-live="assertive" className="mt-3 min-h-5 text-sm font-medium text-accent-deep">
        {formError ?? ""}
      </p>
    </form>
  );
}
