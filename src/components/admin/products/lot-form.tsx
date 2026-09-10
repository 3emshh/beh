"use client";

// next/navigation, NOT @/i18n/navigation: /admin lives outside [locale].
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { TARGET_AUDIENCES, type TargetAudience } from "@/db/enums";
import {
  createLot,
  updateLot,
  type LotFormInput,
  type ProductActionResult,
  type ProductField,
} from "@/lib/admin/product-actions";
import { useProductActionErrorText } from "./error-text";
import { CheckboxField, ChipChoice, FormSection, NumberField, TextAreaField, TextField } from "./fields";
import { PhotoUpload } from "./photo-upload";

/**
 * The LOT form — friperie sold by the kilo.
 *
 * It has no size, no colour, no stock and no brand, and it does not have them by
 * ABSENCE, not by a disabled input: this is a different component from the piece
 * form, posting to a different server action (`createLot` / `updateLot`) that
 * writes weight_kg + target_audience and NULLs brand + category. There is no
 * shared "product form" with a `kind` switch, because that switch is exactly
 * where a lot would one day acquire a size.
 *
 * The state lives here and the action receives a typed object, not FormData: the
 * photo list is an array and its ORDER is the data.
 */

export interface LotFormValues {
  nameFr: string;
  nameAr: string;
  descriptionFr: string;
  descriptionAr: string;
  /** In DA, as typed. Converted to centimes by the action, never here. */
  price: string;
  /** Whole kilos, as typed. */
  weightKg: string;
  targetAudience: TargetAudience;
  active: boolean;
  /** Photo URLs, first one is the cover. */
  images: string[];
}

/** A brand-new lot: on sale, for women, 5 kg — the shop's most common lot. */
export function emptyLotValues(): LotFormValues {
  return {
    nameFr: "",
    nameAr: "",
    descriptionFr: "",
    descriptionAr: "",
    price: "",
    weightKg: "5",
    targetAudience: "femme",
    active: true,
    images: [],
  };
}

/** The weights she sells: one tap instead of the numeric keypad. */
const WEIGHT_PRESETS = ["3", "5", "10"] as const;

/**
 * Audience label per enum value. An explicit map rather than a computed
 * `audience${value}`: next-intl v4 types its keys from the message file, so a
 * renamed key is a compile error instead of a blank chip on her phone.
 */
const AUDIENCE_LABEL_KEY = {
  femme: "audienceFemme",
  homme: "audienceHomme",
  mixte: "audienceMixte",
  enfant: "audienceEnfant",
} as const satisfies Record<TargetAudience, string>;

export function LotForm({
  productId,
  initial,
}: {
  /** Absent on the creation route: then the form calls `createLot`. */
  productId?: number;
  initial?: LotFormValues;
}) {
  const t = useTranslations("admin.products");
  const tCommon = useTranslations("admin.common");
  const errorText = useProductActionErrorText();
  const router = useRouter();

  const [values, setValues] = useState<LotFormValues>(initial ?? emptyLotValues());
  const [fields, setFields] = useState<Partial<Record<ProductField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  // Lifted out of PhotoUpload: saving while a photo is still on its way would
  // post the image list without it and confirm the save anyway.
  const [photoBusy, setPhotoBusy] = useState(false);

  const set = <K extends keyof LotFormValues>(key: K, value: LotFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    // Clearing the field's own message as she fixes it: keeping a red sentence
    // under an input she has just corrected reads as "still wrong".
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

    const input: LotFormInput = {
      nameFr: values.nameFr,
      nameAr: values.nameAr,
      descriptionFr: values.descriptionFr,
      descriptionAr: values.descriptionAr,
      price: values.price,
      weightKg: values.weightKg,
      targetAudience: values.targetAudience,
      active: values.active,
      images: values.images.map((url) => ({ url })),
    };

    startTransition(async () => {
      let result: ProductActionResult;
      try {
        result = productId === undefined ? await createLot(input) : await updateLot(productId, input);
      } catch {
        // `requireAdmin()` throws on an expired session, and so does a request
        // that dies on the way. Without this the button stays on
        // "Enregistrement…" for ever and she is told nothing.
        setFormError(errorText("admin.orders.transition.expired"));
        return;
      }

      if (result.ok) {
        // The list confirms the save (`?enregistre=`), because this form is about
        // to unmount and a message rendered here would go with it.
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
      <FormSection title={t("lot.heading")}>
        <p className="mt-1 text-sm leading-relaxed text-muted">{t("lot.noSizes")}</p>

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

      <FormSection title={t("form.price")}>
        <NumberField
          label={t("form.price")}
          hint={t("form.priceHint")}
          value={values.price}
          onChange={(value) => set("price", value)}
          error={fields.price}
        />
        <NumberField
          label={t("lot.weight")}
          hint={t("lot.weightHint")}
          value={values.weightKg}
          onChange={(value) => set("weightKg", value)}
          error={fields.weightKg}
          presets={WEIGHT_PRESETS}
          suffix="kg"
        />
        <ChipChoice
          label={t("lot.audience")}
          value={values.targetAudience}
          error={fields.targetAudience}
          options={TARGET_AUDIENCES.map((audience) => ({
            value: audience,
            label: t(`lot.${AUDIENCE_LABEL_KEY[audience]}`),
          }))}
          onChange={(value) => set("targetAudience", value)}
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

      {/* Always in the DOM, so a message that appears later is announced. */}
      <p role="alert" aria-live="assertive" className="mt-3 min-h-5 text-sm font-medium text-accent-deep">
        {formError ?? ""}
      </p>
    </form>
  );
}
