---
name: beh-domain
description: Load when touching products, variants, orders, customers, money, order statuses, the admin, or i18n for Boutique d'Élégance Hollandaise (BEH). Encodes the business rules the owner asked for and the things that must never be built.
---

# BEH domain rules

Boutique d'Élégance Hollandaise is a clothing shop on the 2nd floor of Centre commercial Mohammed Yamoul, Bab Ezzouar, Alger (store number and opening hours: TODO, ask the owner). The owner runs everything from her phone. The site is the shop window the physical shop lacks. Pickup in store is the default; delivery is the paid option. One Next.js 15 app (App Router, TypeScript, Tailwind v4) holds storefront and admin; the project stays on 15, moving to 16 is not planned. Data lives in PostgreSQL via Drizzle. No Medusa, Shopify or WooCommerce.

## Where things live (after phase 3)

| Path | Role |
|---|---|
| `src/db/schema.ts` | Drizzle tables: `wilaya`, `commune`, `product`, `variant`, `productImage`, `customer`, `order`, `orderItem`, `shippingRate`, `orderEvent` (SQL names singular snake_case: `wilaya`, `commune`, `product`, `variant`, `product_image`, `customer`, `order`, `order_item`, `shipping_rate`, `order_event`) |
| `src/db/enums.ts` | `PRODUCT_KINDS`, `TARGET_AUDIENCES`, `FULFILLMENTS`, `ORDER_STATUSES`, `ORDER_SOURCES` (as const tuples), derived union types, `ALLOWED_TRANSITIONS` |
| `src/db/index.ts` | postgres-js client + `db` instance, reads `DATABASE_URL` |
| `src/db/seed.ts` | the 69 wilayas and 1541 communes of the snapshot, then 6 lots, 12 pieces with variants, `shipping_rate` for all 69 wilayas (placeholder prices) |
| `src/db/data/dz-geo.json` | committed snapshot of the Algerian divisions (69 wilayas, 1541 communes), the phase-1 bootstrap for `wilaya`/`commune`; see the `dz-ecommerce` skill |
| `drizzle/` | generated SQL migrations (`npm run db:generate`, `npm run db:migrate`): `0000_init` (phase 1), `0001_order_counter` (phase 3: the `order_counter` table, `order.lookup_token` and `order_item.name_snapshot_ar`). A committed migration is never edited; a change is a new file. |
| `src/lib/checkout/` | phase 3, server side of an order: `schema.ts` (zod v4 input schemas), `actions.ts` (`"use server"`: `placeOrder`, `fetchCommunes`, `lookupOrder`), `pricing.ts` (pure: `computeTotals`, `formatOrderNumber`, `pickupDeadline`), `shipping.ts` (`listDeliverableWilayas`, `getDeliveryPrice`), `order-lookup.ts` (`OrderView`, the cookie token, `getOrderForCookie`, `getOrderByPhone`) |
| `src/components/checkout/` | the checkout form (client) and its recap |
| `src/components/order/` | the confirmation screen and the phone lookup form |
| `scripts/db-local.ts` | embedded PostgreSQL for dev, data in `.pgdata/` |
| `scripts/migrate.ts` | programmatic migration runner |
| `scripts/build-dz-snapshot.ts` | offline one-off generator of `src/db/data/dz-geo.json` from `algerian-geo`; not an npm script. `sync:dz` will supersede it, and `sync:dz` is not built (see `dz-ecommerce`) |
| `src/lib/money.ts` | `formatDzd(centimes, locale)`, `toCentimes(dzd)` |
| `src/lib/dz/wilaya.ts`, `src/lib/dz/phone.ts` | Algeria helpers (see the `dz-ecommerce` skill) |
| `src/i18n/routing.ts`, `navigation.ts`, `request.ts`, `src/middleware.ts` | next-intl v4 wiring, locales `fr` (default) and `ar`, `localePrefix: 'always'` |
| `messages/fr.json`, `messages/ar.json` | every UI string; `fr.json` is the typed source of truth via `global.d.ts` |
| `src/app/(store)/[locale]/` | storefront root layout (`<html lang dir>`) and pages |
| `src/app/(admin)/admin/` | phase 4, second root layout, outside `[locale]` |

## Two product kinds, two forms

`product.kind` is `'lot' | 'piece'` (pgEnum `product_kind`). They are different things sold in different ways; do not model them as one generic product with optional fields in the UI.

**lot (Friperie, second-hand):** sold per kilo in bundles. Columns that matter: `weight_kg` (integer kg: 3, 5, 10), `target_audience` (`femme | homme | mixte | enfant`, pgEnum `target_audience`), `price_dzd` for the whole lot. No size, no colour, no brand, no `variant` rows. Quantity in the cart means number of lots. Stock for lots is not tracked per item in phase 1; `active` toggles visibility.

**piece (Prêt-à-porter, new):** sold per piece. Columns: `brand`, `category`. Every sellable combination is a `variant` row (`product_id`, `size`, `color`, `stock_qty`). The cart references `variant_id`; `stock_qty` is the availability check at order time and nothing decrements it — see "Stock is validated but never decremented" under *Checkout and order creation*; whether a `pending` order should reserve stock is still the owner's to decide. A piece with no variants can't be ordered.

Rules:
- Admin gets two separate forms, `/admin/produits/nouveau-lot` and `/admin/produits/nouvelle-piece` (names may vary, the separation may not). Never one form with fields that hide depending on kind.
- zod schemas are discriminated on `kind`; a lot payload with `brand` or a piece payload with `weight_kg` is a validation error.
- `product_image.url` is a path on our own origin (`/images/products/...`). Never an external URL.
- `slug` is unique and stable; `name_fr`/`name_ar` are required (NOT NULL). `description_fr`/`description_ar` are nullable in the DB (`text`), but the admin product forms (phase 4) must require both so every product ships with FR and AR copy; the seed always provides both.

## Storefront conventions (phase 2, in force)

These are the rules the public pages already follow. Breaking one of them is a regression, not a style choice.

- **Two kinds, two detail pages under one route.** `/[locale]/p/[slug]` serves both, but it renders two different pages, not one generic form with optional fields. A lot shows weight and target audience, has no size, no colour and no variant picker, and its quantity means a number of lots. A piece shows brand and category and a size × colour picker built from its `variant` rows, with the stock of the selected combination. The add-to-cart control is a separate component per kind (`AddToCartLot`, `AddToCartPiece`), and the back link returns to the catalogue the product belongs to. Don't merge the two into one picker that hides fields depending on `kind`.
- **The cart is client-only.** It lives in `localStorage` under `beh.cart.v1` and nowhere else: no cart table, no session, no server state. It leaves the browser once, when the customer confirms her order, and then only as `{ productId, variantId, qty }` per line. Each line stores both the French and the Arabic name, so switching locale keeps the cart readable instead of emptying or half-translating it.
- **Cart prices are a display snapshot.** The amounts a line carries are what was shown when the visitor added it, kept in integer centimes. Checkout recomputes every unit price, subtotal, shipping and total on the server from the current `product` / `variant` and `shipping_rate` rows; a client total is never trusted, and a price that moved between adding and ordering is resolved by the server value.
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

Every status change inserts an `order_event` (`order_id`, `from_status`, `to_status`, `note`, `created_at`) inside the same transaction as the `order.status` update. Creating an order writes the first one, with `from_status = NULL` and `to_status = 'pending'`: the history of an order starts where the order does, and `from_status` is nullable for exactly that row. Cancellation writes `cancel_reason` on the order and repeats it in the event note. An empty `cancel_reason` is a validation error, not a default value.

**`pending -> confirmed` is manual, always.** The owner phones the customer, then taps confirm. Confirming before shipping roughly halves cash-on-delivery refusals, and that is the business model. Do not build automatic confirmation, a "confirm all" button, a timer, or a webhook that confirms. Phase 4's `/admin/leads` is the list of `pending` orders with a tel: link and a WhatsApp link per lead.

Delivery details: `shipped` is when the parcel leaves with the carrier (`yalidine_tracking` filled in). `delivered` is set by the owner from the carrier's status; no carrier webhook in phase 1.

## Pickup first, delivery is the paid option

- Checkout pre-selects `fulfillment = 'pickup'`. Pickup is free; `shipping_dzd = 0`.
- Pickup orders get `pickup_deadline = created_at + 48 h`. `wilaya_code`, `commune`, `address` stay NULL on the order (the customer record may still have them).
- Delivery orders require `wilaya_code`, `commune`, `address`. `shipping_dzd` is read from `shipping_rate` for that wilaya server-side at order creation, and the same price is displayed in the form as soon as the wilaya is chosen. The customer never discovers the shipping cost at the confirmation step.
- `wilaya_code` on `order`, `customer` and `shipping_rate` is a foreign key to `wilaya.code` (`on delete restrict`); there is no CHECK constraint on wilaya codes any more, because the administrative division is data that changes. Only wilayas with `active = true` may be offered at checkout. `order.commune` / `customer.commune` stay plain varchar name columns — a snapshot of what the customer picked, not a foreign key. Details, and why the `sync:dz` refresh is decided but not built: `dz-ecommerce`.
- `total_dzd = subtotal_dzd + shipping_dzd`, computed on the server from `order_item` rows, never trusted from the client.

## Checkout and order creation (phase 3, in force)

`/[locale]/commander` is the only way an order is created from the site. The steps are the client's spec and their order is not a design choice: **pickup or delivery (pickup preselected) → wilaya then commune, with the delivery price shown the moment the wilaya is picked → first name, last name, phone, plus address when delivering → a separate, never pre-ticked consent box → review, then confirm.** No account, no password, no e-mail field, no payment step.

- **The client sends ids and quantities, and the amounts it was displaying — the second group is only ever compared.** The cart posts `{ productId, variantId, qty }` per line plus the price it showed (`expectedUnitPriceDzd`, and `expectedTotalDzd` for the order). The server re-reads the name, the price, `active` and `stock_qty` from the database, rebuilds every `name_snapshot` and `unit_price_dzd`, and recomputes `subtotal_dzd`, `shipping_dzd` and `total_dzd`. A price coming from the browser is never used as an amount, anywhere. It is compared to the database figure and, when the two disagree, the order is REFUSED with `errors.priceChanged` and the current prices are handed back so the recap can be redrawn: a price that moves between the review and the confirm must never be applied in silence, because the confirmation page is the one screen the customer keeps.
- **Shipping.** `shipping_dzd = 0` for pickup. For delivery it is the `price_dzd` (home delivery) of that wilaya's `shipping_rate` row, read server-side at creation. `stopdesk_price_dzd` is ignored: there is no `delivery_mode` column and stopdesk is not offered. `total_dzd = subtotal_dzd + shipping_dzd`, integers, no float anywhere.
- **Validation is zod v4 on the whole input**, cart lines included (positive integer ids, `qty` an integer 1..99, at most 50 lines). Beyond the shape: the wilaya must exist **and** be `active`, the commune must exist **and** belong to that wilaya, a variant must belong to its product, the product must be `active`, and a piece line may not exceed `stock_qty`. Each of those has a per-line message the form can show against the right line.
- **Server actions return a typed result**, `{ ok: true, orderNumber }` or `{ ok: false, errors }`, and never throw a raw error at the customer. Error values are message keys (`"errors.invalidPhone"`, or `"errors.lineStock|name=Robe midi|available=2"` with the params after the first `|`), so the server stays locale-free and the client renders them with `t()`.
- **Stock is validated but never decremented.** Placing an order leaves `variant.stock_qty` untouched. Whether a `pending` order should reserve stock is an open business decision for the owner — she confirms by phone and may sell the same piece in the shop meanwhile — so nothing here pretends to have decided it. If it is decided later, it belongs in the same transaction as the order, with the reverse move on cancellation, and it is a schema-and-domain change, not a quick patch in a component.
- **Pickup deadline.** A pickup order gets `pickup_deadline = created_at + 48 h`; a delivery order keeps it NULL, and the CHECK constraints enforce both directions (a delivery order must have wilaya + commune + address and no deadline; a pickup order must have a deadline and none of the three).
- **Every new order is `pending`.** There is no path, anywhere, that creates a `confirmed` order.

## Money

All amounts are DZD stored as integer centimes: `price_dzd`, `unit_price_dzd`, `subtotal_dzd`, `shipping_dzd`, `total_dzd`, `stopdesk_price_dzd`. 2 500 DA is `250000`. This holds in the DB, in server actions, in the cart state and in zod schemas (`z.number().int().nonnegative()`). Formatting happens only at the render edge with `formatDzd(centimes, locale)` from `src/lib/money.ts` (Intl, `fr-DZ` / `ar-DZ`, currency DZD, 0 fraction digits). Admin forms take whole dinars and convert with `toCentimes()` once, at the boundary. Never `parseFloat` a price, never multiply floats.

`order_item.name_snapshot` and `unit_price_dzd` freeze what was sold; later product edits must not change past orders. `name_snapshot_ar` freezes the same label in Arabic (product `name_ar` plus the translated size / colour) so the /ar confirmation page does not fall back to French; it is nullable and display-only, the French snapshot stays the canonical record, and neither is ever re-joined to `product` at render time.

## Order numbers

Format `BEH-YYYY-NNNN`, e.g. `BEH-2026-0001`, and the sequence restarts each year. Built in phase 3, and the rules are fixed:

- The counter is the table `order_counter(year integer PRIMARY KEY, last_number integer NOT NULL DEFAULT 0)`, added by `drizzle/0001_order_counter.sql`. One row per year; no other table and no in-process counter.
- A number is allocated **inside the order transaction**, with one statement that both reserves and returns it:

  ```sql
  INSERT INTO order_counter (year, last_number) VALUES ($1, 1)
  ON CONFLICT (year) DO UPDATE SET last_number = order_counter.last_number + 1
  RETURNING last_number
  ```

  Two simultaneous checkouts therefore cannot take the same number: the row lock is held by the transaction until it commits. Never read-then-write, never `SELECT max(order_number)`, never generate the number outside the transaction.
- The year comes from the **server** clock in `Africa/Algiers`, never from the client and never from UTC: an order placed at 00:30 on 1 January in Algiers belongs to the new year.
- `formatOrderNumber(year, seq)` in `src/lib/checkout/pricing.ts` zero-pads the sequence to four digits and simply lets it grow to five past 9999. It never wraps and never truncates: a shop that sells 10 000 orders in a year gets `BEH-2026-10000`, not a collision.
- `order.order_number` is unique in the database as the last line of defence.

## The confirmation page and the order lookup

`/[locale]/commande/[orderNumber]` is the artefact of the whole purchase: the customer screenshots it and finds it again in her WhatsApp history months later. Two rules govern it.

**One screenshot has to be enough.** Everything is visible at once — no accordion, no tab, no "see details" link, no client-side fetching: the order number as the most prominent, selectable element; the status and, for a pending order, the plain statement that the shop will telephone to confirm (never wording that suggests the order is confirmed or paid); for pickup the 2nd floor, the mall and city, the store number (still the "à confirmer" placeholder from `boutique.storeNumber` — never invent one) and the pickup deadline as an absolute localised date and time; for delivery the wilaya, commune, address and shipping cost; the items with quantity and unit price, then subtotal, shipping and total; the shop's phone. On a 360 px screen the first card already carries the number, the deadline or the address, and the total. Adding a fold, a "détails" toggle or a second page to this screen is a regression.

**The number alone opens nothing.** Order numbers are sequential and guessable, so the page shows an order only in two cases: the visitor's own browser carries the httpOnly, `sameSite=lax`, secure-in-production cookie whose per-order token matches `order.lookup_token` (a NULL token matches nothing, ever); or she gives the phone number the order was placed with, checked against the order's customer. One generic error for a wrong number and a wrong phone alike — never reveal whether an order number exists — plus a distinct message when the best-effort, process-local attempt throttle trips. Both states are `robots: noindex`. `/[locale]/commande` (no segment, linked from the footer) is the entry point for a customer who has her number on paper: it validates the SHAPE only, touches no database, and redirects to `/[locale]/commande/<number>` where the phone is still asked — identically for a real and an invented number. Never let a screen skip that phone step, do not e-mail or SMS the link, and do not put the token in the URL.

## Customers

- Identity is the normalized phone (`0XXXXXXXXX`, `customer.phone` unique). No accounts, no passwords, no e-mail field required. Checkout looks the customer up by that normalised phone: an existing row is reused (so her orders stay under one customer), and her first name, last name and — on a delivery order — wilaya, commune and address are refreshed from what she just typed, because the newest order is the freshest address we have.
- `marketing_consent` is boolean, default `false`, and the checkbox is never pre-ticked. **The order must go through without it**, and nothing about it may block or nag. When she ticks it, set `marketing_consent = true` and stamp `marketing_consent_at`. Checkout only ever **grants** consent: an unticked box on a later order is not an express withdrawal and must never flip a `true` back to `false`. Withdrawal is a deliberate act, handled from the admin. A customer with `marketing_consent = false` must never be contacted for promotions (loi 18-05 requires prior express consent, see `dz-ecommerce`). `notes` is free text for the owner only.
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

User accounts, wishlist, reviews, discount codes, e-mail sending, subscriptions, multilingual admin, chat widget, AI features, payment integration, multi-vendor, automatic order confirmation, automatic stock reservation.

The Yalidine integration and `npm run sync:dz` are a separate case: decided in principle, deliberately left out of phase 3, and attached to no phase. Don't start them as a side effect of another task, and don't leave a stub, a client or a carrier column behind "for later" — see `dz-ecommerce` for the decision they have to be built on.

## i18n and RTL

- Every visible string comes from `messages/fr.json` and `messages/ar.json` via `useTranslations` / `getTranslations`. Add the key to both files in the same change. No string literals in JSX, including aria-labels and placeholders.
- `fr` is the default, `ar` is RTL: the root layout renders `<html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>`.
- The brand is never translated. "Boutique d'Élégance Hollandaise" is a claim of Dutch origin, so `common.brand` is the same Latin string in `fr.json` and `ar.json`, and the Arabic pages carry `common.brandSubtitle` (an Arabic subtitle) underneath instead of a translated name. In the DOM — header, footer, home heading, footer copyright — the brand is rendered through `src/components/brand-name.tsx`, a `<bdi dir="ltr" lang="fr">`, so the apostrophe and punctuation don't reorder inside the RTL line while the element still aligns to the start of that line; `dir` goes on the brand element itself, never on the surrounding block (that would left-align it on `/ar`). `metadata.title`, `metadata.titleTemplate` and `og:title` are plain text with no markup possible, so on `/ar` the `<title>` simply starts with the Latin brand — that is intended. The Arabic subtitle stays RTL, keeps `rtl:tracking-normal`, and never gets positive letter-spacing.
- Tailwind: logical utilities only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `rounded-s-`, `border-e`). `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right` are bugs in this codebase. Directional icons (arrows, chevrons) get `rtl:-scale-x-100`.
- Fonts come from `next/font/google` (downloaded at build, served from our origin), declared in the store root layout `src/app/(store)/[locale]/layout.tsx`: Inter exposes `--font-latin`, Noto Sans Arabic exposes `--font-arabic` (declared with `preload: false` so French pages never download it). `src/app/globals.css` derives `--font-sans` from `--font-active`, which is set per `html[lang]` (`fr` -> `--font-latin`; `ar` -> `--font-arabic, --font-latin`). Any additional root layout (admin, phase 4) must import the same two font objects and put `${latinSans.variable} ${arabicSans.variable}` on `<html>`, otherwise the page silently falls back to the system sans stack. Never declare a font with `variable: "--font-sans"`.
- Links use `Link` from `src/i18n/navigation.ts`, never `next/link`, so the locale prefix is kept.
- Numbers and dates: `Intl` with `fr-DZ` / `ar-DZ`. Dates go through next-intl's formatter (`useFormatter()` / `getFormatter()`), never through a hardcoded locale string, and `src/i18n/request.ts` pins `timeZone: "Africa/Algiers"` (UTC+1, no DST) so a date rendered on the server and the same date rendered in the browser cannot disagree. A deadline is always shown as an absolute date and time — a customer reads her confirmation again days later, and "in 2 days" would be a lie by then.

## Privacy

No third party receives personal data. No Google Analytics, Vercel Analytics, Sentry, cloud LLM calls, external image CDNs, external scripts, iframes or embeds. Analytics, if any, is self-hosted Umami in a separate container on our own infrastructure. Every request from the visitor's browser goes to our origin. If a change adds an external hostname to `next.config.ts` images or a `<script src>` to a page, it is wrong.
