---
name: beh-domain
description: Load when touching products, variants, orders, customers, money, order statuses, the admin, or i18n for Boutique d'Élégance Hollandaise (BEH). Encodes the business rules the owner asked for and the things that must never be built.
---

# BEH domain rules

Boutique d'Élégance Hollandaise is a clothing shop on the 2nd floor of Centre commercial Mohammed Yamoul, Bab Ezzouar, Alger (store number and opening hours: TODO, ask the owner). The owner runs everything from her phone. The site is the shop window the physical shop lacks. Pickup in store is the default; delivery is the paid option. One Next.js 15 app (App Router, TypeScript, Tailwind v4) holds storefront and admin; the project stays on 15, moving to 16 is not planned. Data lives in PostgreSQL via Drizzle. No Medusa, Shopify or WooCommerce.

## Where things live (after phase 1)

| Path | Role |
|---|---|
| `src/db/schema.ts` | Drizzle tables: `wilaya`, `commune`, `product`, `variant`, `productImage`, `customer`, `order`, `orderItem`, `shippingRate`, `orderEvent` (SQL names singular snake_case: `wilaya`, `commune`, `product`, `variant`, `product_image`, `customer`, `order`, `order_item`, `shipping_rate`, `order_event`) |
| `src/db/enums.ts` | `PRODUCT_KINDS`, `TARGET_AUDIENCES`, `FULFILLMENTS`, `ORDER_STATUSES`, `ORDER_SOURCES` (as const tuples), derived union types, `ALLOWED_TRANSITIONS` |
| `src/db/index.ts` | postgres-js client + `db` instance, reads `DATABASE_URL` |
| `src/db/seed.ts` | the 69 wilayas and 1541 communes of the snapshot, then 6 lots, 12 pieces with variants, `shipping_rate` for all 69 wilayas (placeholder prices) |
| `src/db/data/dz-geo.json` | committed snapshot of the Algerian divisions (69 wilayas, 1541 communes), the phase-1 bootstrap for `wilaya`/`commune`; see the `dz-ecommerce` skill |
| `drizzle/` | generated SQL migrations (`npm run db:generate`, `npm run db:migrate`) |
| `scripts/db-local.ts` | embedded PostgreSQL for dev, data in `.pgdata/` |
| `scripts/migrate.ts` | programmatic migration runner |
| `scripts/build-dz-snapshot.ts` | offline one-off generator of `src/db/data/dz-geo.json` from `algerian-geo`; not an npm script, superseded by phase 3's `sync:dz` |
| `src/lib/money.ts` | `formatDzd(centimes, locale)`, `toCentimes(dzd)` |
| `src/lib/dz/wilaya.ts`, `src/lib/dz/phone.ts` | Algeria helpers (see the `dz-ecommerce` skill) |
| `src/i18n/routing.ts`, `navigation.ts`, `request.ts`, `src/middleware.ts` | next-intl v4 wiring, locales `fr` (default) and `ar`, `localePrefix: 'always'` |
| `messages/fr.json`, `messages/ar.json` | every UI string; `fr.json` is the typed source of truth via `global.d.ts` |
| `src/app/(store)/[locale]/` | storefront root layout (`<html lang dir>`) and pages |
| `src/app/(admin)/admin/` | phase 4, second root layout, outside `[locale]` |

## Two product kinds, two forms

`product.kind` is `'lot' | 'piece'` (pgEnum `product_kind`). They are different things sold in different ways; do not model them as one generic product with optional fields in the UI.

**lot (Friperie, second-hand):** sold per kilo in bundles. Columns that matter: `weight_kg` (integer kg: 3, 5, 10), `target_audience` (`femme | homme | mixte | enfant`, pgEnum `target_audience`), `price_dzd` for the whole lot. No size, no colour, no brand, no `variant` rows. Quantity in the cart means number of lots. Stock for lots is not tracked per item in phase 1; `active` toggles visibility.

**piece (Prêt-à-porter, new):** sold per piece. Columns: `brand`, `category`. Every sellable combination is a `variant` row (`product_id`, `size`, `color`, `stock_qty`). The cart references `variant_id`; `stock_qty` is what gets decremented. A piece with no variants can't be ordered.

Rules:
- Admin gets two separate forms, `/admin/produits/nouveau-lot` and `/admin/produits/nouvelle-piece` (names may vary, the separation may not). Never one form with fields that hide depending on kind.
- zod schemas are discriminated on `kind`; a lot payload with `brand` or a piece payload with `weight_kg` is a validation error.
- `product_image.url` is a path on our own origin (`/images/products/...`). Never an external URL.
- `slug` is unique and stable; `name_fr`/`name_ar` are required (NOT NULL). `description_fr`/`description_ar` are nullable in the DB (`text`), but the admin product forms (phase 4) must require both so every product ships with FR and AR copy; the seed always provides both.

## Storefront conventions (phase 2, in force)

These are the rules the public pages already follow. Breaking one of them is a regression, not a style choice.

- **Two kinds, two detail pages under one route.** `/[locale]/p/[slug]` serves both, but it renders two different pages, not one generic form with optional fields. A lot shows weight and target audience, has no size, no colour and no variant picker, and its quantity means a number of lots. A piece shows brand and category and a size × colour picker built from its `variant` rows, with the stock of the selected combination. The add-to-cart control is a separate component per kind (`AddToCartLot`, `AddToCartPiece`), and the back link returns to the catalogue the product belongs to. Don't merge the two into one picker that hides fields depending on `kind`.
- **The cart is client-only.** It lives in `localStorage` under `beh.cart.v1` and nowhere else: no cart table, no session, no server state, nothing sent anywhere until checkout in phase 3. Each line stores both the French and the Arabic name, so switching locale keeps the cart readable instead of emptying or half-translating it.
- **Cart prices are a display snapshot.** The amounts a line carries are what was shown when the visitor added it, kept in integer centimes. Phase 3 recomputes every unit price, subtotal, shipping and total on the server from the current `product` / `variant` and `shipping_rate` rows; a client total is never trusted, and a price that moved between adding and ordering is resolved by the server value.
- **Catalogue filtering goes through the URL.** `?categorie=` and `?taille=` on `/[locale]/pret-a-porter`, read server-side from `searchParams`, so filtering works with JavaScript off, survives a reload, and can be shared or linked. Filter state is not React state and not `localStorage`. A lot has no category and no size, so `/[locale]/friperie` carries no filters and simply lists every active lot, lightest first.
- **Product images have a fixed frame.** Always the same aspect ratio with `object-cover`, and a placeholder (its alt text from `catalog.imagePlaceholder`) when a product has no image, so a listing never reflows as photos load or shifts when one product lacks a picture. Local files only; the seed's `.svg` images are passed `unoptimized` because the Next image optimizer refuses SVG and `dangerouslyAllowSVG` stays off.
- **Database values are translated when we can, shown raw when we can't.** `category`, `size` and `color` come from the database as free strings. Render them through the matching `catalog.categories.*`, `catalog.sizes.*` or `catalog.colors.*` key when it exists, and fall back to the stored string when it does not. A value the owner types tomorrow must appear as itself, never as a missing-message error or an empty label.

## Order status machine

pgEnum `order_status`, exactly these values and no others:

```
pending -> confirmed -> ready_for_pickup -> picked_up   (fulfillment = pickup)
pending -> confirmed -> shipped          -> delivered   (fulfillment = delivery)
any non-terminal -> cancelled            (cancel_reason REQUIRED)
```

Terminal: `picked_up`, `delivered`, `cancelled`. `ALLOWED_TRANSITIONS` in `src/db/enums.ts` is the single source of truth; every server action that changes a status checks it and refuses anything else. The branch after `confirmed` is dictated by `order.fulfillment`: a pickup order can't go to `shipped`, a delivery order can't go to `ready_for_pickup`.

Every status change inserts an `order_event` (`order_id`, `from_status`, `to_status`, `note`, `created_at`) inside the same transaction as the `order.status` update. Cancellation writes `cancel_reason` on the order and repeats it in the event note. An empty `cancel_reason` is a validation error, not a default value.

**`pending -> confirmed` is manual, always.** The owner phones the customer, then taps confirm. Confirming before shipping roughly halves cash-on-delivery refusals, and that is the business model. Do not build automatic confirmation, a "confirm all" button, a timer, or a webhook that confirms. Phase 4's `/admin/leads` is the list of `pending` orders with a tel: link and a WhatsApp link per lead.

Delivery details: `shipped` is when the parcel leaves with the carrier (`yalidine_tracking` filled in). `delivered` is set by the owner from the carrier's status; no carrier webhook in phase 1.

## Pickup first, delivery is the paid option

- Checkout pre-selects `fulfillment = 'pickup'`. Pickup is free; `shipping_dzd = 0`.
- Pickup orders get `pickup_deadline = created_at + 48 h`. `wilaya_code`, `commune`, `address` stay NULL on the order (the customer record may still have them).
- Delivery orders require `wilaya_code`, `commune`, `address`. `shipping_dzd` is read from `shipping_rate` for that wilaya server-side at order creation, and the same price is displayed in the form as soon as the wilaya is chosen. The customer never discovers the shipping cost at the confirmation step.
- `wilaya_code` on `order`, `customer` and `shipping_rate` is a foreign key to `wilaya.code` (`on delete restrict`); there is no CHECK constraint on wilaya codes any more, because the administrative division is data that changes. Only wilayas with `active = true` may be offered at checkout. `order.commune` / `customer.commune` stay plain varchar name columns — a snapshot of what the customer picked, not a foreign key. Details and the phase-3 `sync:dz` refresh: `dz-ecommerce`.
- `total_dzd = subtotal_dzd + shipping_dzd`, computed on the server from `order_item` rows, never trusted from the client.

## Money

All amounts are DZD stored as integer centimes: `price_dzd`, `unit_price_dzd`, `subtotal_dzd`, `shipping_dzd`, `total_dzd`, `stopdesk_price_dzd`. 2 500 DA is `250000`. This holds in the DB, in server actions, in the cart state and in zod schemas (`z.number().int().nonnegative()`). Formatting happens only at the render edge with `formatDzd(centimes, locale)` from `src/lib/money.ts` (Intl, `fr-DZ` / `ar-DZ`, currency DZD, 0 fraction digits). Admin forms take whole dinars and convert with `toCentimes()` once, at the boundary. Never `parseFloat` a price, never multiply floats.

`order_item.name_snapshot` and `unit_price_dzd` freeze what was sold; later product edits must not change past orders.

## Order numbers

Format `BEH-YYYY-NNNN`, e.g. `BEH-2026-0001`, sequence restarts each year. The generator lands in phase 3 and needs a small counter table (planned addition to the schema, roughly `order_counter(year, last_value)`) updated inside the order-creation transaction so two concurrent checkouts can't get the same number. `order.order_number` is unique.

## Customers

- Identity is the normalized phone (`0XXXXXXXXX`, `customer.phone` unique). No accounts, no passwords, no e-mail field required. Checkout upserts the customer by phone.
- `marketing_consent` is boolean, default `false`, and the checkbox is unchecked by default. When the customer ticks it, set `marketing_consent_at = now()`; when they don't, leave `false`/NULL. A customer with `marketing_consent = false` must never be contacted for promotions (Loi 18-05 opt-in rule, see `dz-ecommerce`). `notes` is free text for the owner only.
- `order.source` (pgEnum `order_source`): `web` for site checkouts, `instagram`, `tiktok`, `walk-in` for orders the owner enters by hand in admin.

## Admin (phase 4, don't build earlier)

- Lives at `/admin`, outside `[locale]`, in its own root layout `src/app/(admin)/admin/layout.tsx`. The middleware matcher already excludes `/admin` from locale prefixing.
- French only. Still no hardcoded strings: admin text goes in `messages/fr.json` under an `admin` namespace, and `src/i18n/request.ts` falls back to `fr` for routes outside `[locale]`.
- `robots: { index: false, follow: false }` in the admin layout metadata.
- Authentication is decided: Auth.js with the credentials provider, one owner account, no registration page and no second user. (Lucia was the alternative; it is discontinued, don't reopen it.) The account comes from `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH` with `AUTH_SECRET`, already listed in `.env.example`.
- Phone-first: big tap targets, one column, actions reachable with a thumb.
- Routes: `/admin` (pending orders to phone), `/admin/leads`, `/admin/produits`, `/admin/chiffres`.
- Delivery coverage is owner-editable data: she toggles `wilaya.active` and edits `shipping_rate` from the admin. The seed inserts a wilaya's `active` value once and never overwrites it afterwards, so those toggles survive re-seeding.
- `/admin/chiffres` shows exactly five numbers: orders this month, revenue this month (sum of `total_dzd` of non-cancelled orders), pending orders, cancellation rate, split pickup vs delivery. Keep it five.

## Do not build (ask first, the answer is probably no)

User accounts, wishlist, reviews, discount codes, e-mail sending, subscriptions, multilingual admin, chat widget, AI features, payment integration, multi-vendor, automatic order confirmation.

## i18n and RTL

- Every visible string comes from `messages/fr.json` and `messages/ar.json` via `useTranslations` / `getTranslations`. Add the key to both files in the same change. No string literals in JSX, including aria-labels and placeholders.
- `fr` is the default, `ar` is RTL: the root layout renders `<html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>`.
- The brand is never translated. "Boutique d'Élégance Hollandaise" is a claim of Dutch origin, so `common.brand` is the same Latin string in `fr.json` and `ar.json`, and the Arabic pages carry `common.brandSubtitle` (an Arabic subtitle) underneath instead of a translated name. In the DOM — header, footer, home heading, footer copyright — the brand is rendered through `src/components/brand-name.tsx`, a `<bdi dir="ltr" lang="fr">`, so the apostrophe and punctuation don't reorder inside the RTL line while the element still aligns to the start of that line; `dir` goes on the brand element itself, never on the surrounding block (that would left-align it on `/ar`). `metadata.title`, `metadata.titleTemplate` and `og:title` are plain text with no markup possible, so on `/ar` the `<title>` simply starts with the Latin brand — that is intended. The Arabic subtitle stays RTL, keeps `rtl:tracking-normal`, and never gets positive letter-spacing.
- Tailwind: logical utilities only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `rounded-s-`, `border-e`). `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right` are bugs in this codebase. Directional icons (arrows, chevrons) get `rtl:-scale-x-100`.
- Fonts come from `next/font/google` (downloaded at build, served from our origin), declared in the store root layout `src/app/(store)/[locale]/layout.tsx`: Inter exposes `--font-latin`, Noto Sans Arabic exposes `--font-arabic` (declared with `preload: false` so French pages never download it). `src/app/globals.css` derives `--font-sans` from `--font-active`, which is set per `html[lang]` (`fr` -> `--font-latin`; `ar` -> `--font-arabic, --font-latin`). Any additional root layout (admin, phase 4) must import the same two font objects and put `${latinSans.variable} ${arabicSans.variable}` on `<html>`, otherwise the page silently falls back to the system sans stack. Never declare a font with `variable: "--font-sans"`.
- Links use `Link` from `src/i18n/navigation.ts`, never `next/link`, so the locale prefix is kept.
- Numbers and dates: `Intl` with `fr-DZ` / `ar-DZ`.

## Privacy

No third party receives personal data. No Google Analytics, Vercel Analytics, Sentry, cloud LLM calls, external image CDNs, external scripts, iframes or embeds. Analytics, if any, is self-hosted Umami in a separate container on our own infrastructure. Every request from the visitor's browser goes to our origin. If a change adds an external hostname to `next.config.ts` images or a `<script src>` to a page, it is wrong.
