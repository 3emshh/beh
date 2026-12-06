---
name: beh-domain
description: Load when touching products, variants, orders, customers, money, order statuses, the admin, or i18n for Boutique d'Élégance Hollandaise (BEH). Encodes the business rules the owner asked for and the things that must never be built.
---

# BEH domain rules

Boutique d'Élégance Hollandaise is a clothing shop on the 2nd floor of Centre commercial Mohammed Yamoul, Bab Ezzouar, Alger (store number and opening hours: TODO, ask the owner). The owner runs everything from her phone. The site is the shop window the physical shop lacks. Pickup in store is the default; delivery is the paid option. One Next.js 15 app (App Router, TypeScript, Tailwind v4) holds storefront and admin; the project stays on 15, moving to 16 is not planned. Data lives in PostgreSQL via Drizzle. No Medusa, Shopify or WooCommerce.

## Where things live (after phase 4)

| Path | Role |
|---|---|
| `src/db/schema.ts` | Drizzle tables: `wilaya`, `commune`, `product`, `variant`, `productImage`, `customer`, `order`, `orderItem`, `shippingRate`, `orderEvent` (SQL names singular snake_case: `wilaya`, `commune`, `product`, `variant`, `product_image`, `customer`, `order`, `order_item`, `shipping_rate`, `order_event`) |
| `src/db/enums.ts` | `PRODUCT_KINDS`, `TARGET_AUDIENCES`, `FULFILLMENTS`, `ORDER_STATUSES`, `ORDER_SOURCES` (as const tuples), derived union types, `ALLOWED_TRANSITIONS` |
| `src/db/index.ts` | postgres-js client + `db` instance, reads `DATABASE_URL` |
| `src/db/seed.ts` | the 69 wilayas and 1541 communes of the snapshot, then 6 lots, 12 pieces with variants, `shipping_rate` for all 69 wilayas (placeholder prices) |
| `src/db/data/dz-geo.json` | committed snapshot of the Algerian divisions (69 wilayas, 1541 communes), the phase-1 bootstrap for `wilaya`/`commune`; see the `dz-ecommerce` skill |
| `drizzle/` | generated SQL migrations (`npm run db:generate`, `npm run db:migrate`): `0000_init` (phase 1), `0001_order_counter` (phase 3: the `order_counter` table, `order.lookup_token` and `order_item.name_snapshot_ar`), `0002_wilaya_commune_yalidine_id` (phase 4: `wilaya.yalidine_id` and `commune.yalidine_id`, nullable, each with a unique index that tolerates NULL). A committed migration is never edited; a change is a new file. |
| `src/lib/checkout/` | phase 3, server side of an order: `schema.ts` (zod v4 input schemas), `actions.ts` (`"use server"`: `placeOrder`, `fetchCommunes`, `lookupOrder`), `pricing.ts` (pure: `computeTotals`, `formatOrderNumber`, `pickupDeadline`), `shipping.ts` (`listDeliverableWilayas`, `getDeliveryPrice`), `order-lookup.ts` (`OrderView`, the cookie token, `getOrderForCookie`, `getOrderByPhone`) |
| `src/components/checkout/` | the checkout form (client) and its recap |
| `src/components/order/` | the confirmation screen and the phone lookup form |
| `scripts/db-local.ts` | embedded PostgreSQL for dev, data in `.pgdata/` |
| `scripts/migrate.ts` | programmatic migration runner |
| `scripts/build-dz-snapshot.ts` | offline one-off generator of `src/db/data/dz-geo.json` from `algerian-geo`; not an npm script. Superseded by `sync:dz`, which now exists but has never run for want of credentials (see `dz-ecommerce`) |
| `scripts/sync-dz.ts` | `npm run sync:dz`: read-only refresh of `wilaya` / `commune` from Yalidine's `/wilayas` and `/communes`. Never creates a parcel, never sends customer data, never touches `shipping_rate.active`. `--dry-run` writes nothing. Exits non-zero without `YALIDINE_API_ID` / `YALIDINE_API_TOKEN` |
| `scripts/admin-password.ts` | `npm run admin:password`: prints `AUTH_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` to paste into `.env.local`. Writes no file, stores no clear password |
| `src/lib/money.ts` | the only formatter for amounts: `formatDzd(centimes, locale)`, `formatDzdParts`, `formatDzdInText`, `formatCount`, `formatPercent`, `toCentimes(dzd)`, and `CURRENCY_SYMBOL` (one constant per language) |
| `src/lib/dates.ts` | the only formatter for dates: `formatDate`, `formatDateTime`, `formatTime`, `algiersParts`, in Africa/Algiers |
| `DESIGN.md` | the source of the visual style (ronde 3): colours, type scale, radii, spacing and components of direction 3, Deuxième étage, tuning Sapin. Checked by `npm run lint:design` |
| `src/app/globals.css` | the same tokens as Tailwind 4 `@theme` variables (hex, because `npm run contrast` reads them), the font stack per `html[lang]`, the focus ring |
| `src/fonts/` | `index.ts` (`latinFont`, `arabicFont` via `next/font/local`), the two Noto Kufi Arabic subsets and `OFL.txt`. Built by `scripts/fonts/subset.py` from the google/fonts TTF |
| `src/components/floor-tile.tsx` | `FloorTile`: the floor tile, the one signature (see *Design tokens*) |
| `src/lib/dz/wilaya.ts`, `src/lib/dz/phone.ts` | Algeria helpers (see the `dz-ecommerce` skill) |
| `src/i18n/routing.ts`, `navigation.ts`, `request.ts`, `src/middleware.ts` | next-intl v4 wiring, locales `fr` (default) and `ar`, `localePrefix: 'always'` |
| `messages/fr.json`, `messages/ar.json` | every UI string; `fr.json` is the typed source of truth via `global.d.ts` |
| `src/app/(store)/[locale]/` | storefront root layout (`<html lang dir>`) and pages |
| `src/app/(admin)/admin/` | phase 4: second root layout, outside `[locale]`. `page.tsx` the orders board, `leads/`, `produits/`, `chiffres/` |
| `src/app/(admin-login)/admin/login/` | phase 4: the login page and its action, in a root layout of its own so the signed-out page shares nothing with the admin shell |
| `src/lib/admin/` | phase 4, server side of the admin: `auth.ts` (`requireAdmin()`), `password.ts` (scrypt), `login-throttle.ts`, `orders.ts` + `order-actions.ts` (the status machine and the stock movement), `leads.ts` + `csv.ts`, `products.ts` + `product-actions.ts` + `slug.ts`, `uploads.ts`, `stats.ts` |
| `src/components/admin/` | phase 4 UI: `ui.tsx` (`AdminPage`, `StatCard`), `admin-nav.tsx`, `orders/`, `leads/`, `products/` |
| `src/app/(media)/media/products/[file]/route.ts` | phase 4: streams one uploaded photo. Rejects anything that is not a plain generated filename |
| `storage/products/` | phase 4: photos the owner uploads. **Outside `public/`, gitignored** (`/storage/` in `.gitignore`), served only through the route above |

## Running it locally, without wrecking someone else's work

- **This project's dev server is pinned to port 3210** (`npm run dev` and `npm run start` both pass `-p 3210`). The owner's developer runs several Next projects at once, so port 3000 is normally taken by something else.
- **Never terminate a process you did not start yourself.** Before assuming a port is yours, check what is on it (`netstat -ano | grep ":3210 .*LISTENING"`, then `tasklist //FI "PID eq <pid>"`, and curl the page to see whose app answers). If it is not yours, move to another port — never kill it. A stray `taskkill` on port 3000 has already taken down an unrelated project once.
- Stop what you did start: the dev server, and `npm run db:local` (embedded PostgreSQL on 5432, data in `.pgdata/`). Leave no `postgres.exe` behind.

## Two product kinds, two forms

`product.kind` is `'lot' | 'piece'` (pgEnum `product_kind`). They are different things sold in different ways; do not model them as one generic product with optional fields in the UI.

**lot (Friperie, second-hand):** sold per kilo in bundles. Columns that matter: `weight_kg` (integer kg: 3, 5, 10), `target_audience` (`femme | homme | mixte | enfant`, pgEnum `target_audience`), `price_dzd` for the whole lot. No size, no colour, no brand, no `variant` rows. Quantity in the cart means number of lots. Stock for lots is not tracked per item in phase 1; `active` toggles visibility.

**piece (Prêt-à-porter, new):** sold per piece. Columns: `brand`, `category`. Every sellable combination is a `variant` row (`product_id`, `size`, `color`, `stock_qty`). The cart references `variant_id`; `stock_qty` is the availability check at order time, and it moves at exactly one moment — when the owner confirms the order in the admin. See *Stock moves at `confirmed`, and nowhere else* below. A piece with no variants can't be ordered.

Rules:
- Admin has two separate forms, one per kind, on their own routes under `/admin/produits/nouveau/`. Never one form with fields that hide depending on kind.
- zod schemas are discriminated on `kind`; a lot payload with `brand` or a piece payload with `weight_kg` is a validation error.
- `product_image.url` is a path on our own origin: `/images/products/...` for the seed's files, `/media/products/...` for photos the owner uploaded. Never an external URL.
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

**`pending -> confirmed` is manual, always.** The owner phones the customer, then taps confirm. Confirming before shipping roughly halves cash-on-delivery refusals, and that is the business model. Do not build automatic confirmation, a "confirm all" button, a timer, or a webhook that confirms. The board at `/admin` is where she does it: pending orders first, a `tel:` link and a WhatsApp link on each. (`/admin/leads` is a different screen — the customer list, not the pending queue.) Confirming is also the edge that moves stock; see below.

Delivery details: `shipped` is when the parcel leaves with the carrier (`yalidine_tracking` filled in). `delivered` is set by the owner from the carrier's status; no carrier webhook in phase 1.

## Pickup first, delivery is the paid option

- Checkout pre-selects nothing: the customer chooses pickup or delivery (ronde 4, following GOV.UK). Pickup is listed first and starts with "Gratuit". Pickup is free; `shipping_dzd = 0`.
- Pickup orders get `pickup_deadline = created_at + 48 h`. `wilaya_code`, `commune`, `address` stay NULL on the order (the customer record may still have them).
- Delivery orders require `wilaya_code`, `commune`, `address`. `shipping_dzd` is read from `shipping_rate` for that wilaya server-side at order creation, and the same price is displayed in the form as soon as the wilaya is chosen. The customer never discovers the shipping cost at the confirmation step.
- `wilaya_code` on `order`, `customer` and `shipping_rate` is a foreign key to `wilaya.code` (`on delete restrict`); there is no CHECK constraint on wilaya codes any more, because the administrative division is data that changes. Only wilayas with `active = true` may be offered at checkout. `order.commune` / `customer.commune` stay plain varchar name columns — a snapshot of what the customer picked, not a foreign key. Details of the `sync:dz` refresh, and what it does and does not touch: `dz-ecommerce`.
- `total_dzd = subtotal_dzd + shipping_dzd`, computed on the server from `order_item` rows, never trusted from the client.

## Checkout and order creation (phase 3, in force)

`/[locale]/commander` is the only way an order is created from the site. The steps are the client's spec and their order is not a design choice: **pickup or delivery (nothing preselected; pickup listed first) → wilaya then commune, with the delivery price shown the moment the wilaya is picked → first name, last name, phone, plus address when delivering → a separate, never pre-ticked consent box → review, then confirm.** No account, no password, no e-mail field, no payment step.

- **The client sends ids and quantities, and the amounts it was displaying — the second group is only ever compared.** The cart posts `{ productId, variantId, qty }` per line plus the price it showed (`expectedUnitPriceDzd`, and `expectedTotalDzd` for the order). The server re-reads the name, the price, `active` and `stock_qty` from the database, rebuilds every `name_snapshot` and `unit_price_dzd`, and recomputes `subtotal_dzd`, `shipping_dzd` and `total_dzd`. A price coming from the browser is never used as an amount, anywhere. It is compared to the database figure and, when the two disagree, the order is REFUSED with `errors.priceChanged` and the current prices are handed back so the recap can be redrawn: a price that moves between the review and the confirm must never be applied in silence, because the confirmation page is the one screen the customer keeps.
- **Shipping.** `shipping_dzd = 0` for pickup. For delivery it is the `price_dzd` (home delivery) of that wilaya's `shipping_rate` row, read server-side at creation. `stopdesk_price_dzd` is ignored: there is no `delivery_mode` column and stopdesk is not offered. `total_dzd = subtotal_dzd + shipping_dzd`, integers, no float anywhere.
- **Validation is zod v4 on the whole input**, cart lines included (positive integer ids, `qty` an integer 1..99, at most 50 lines). Beyond the shape: the wilaya must exist **and** be `active`, the commune must exist **and** belong to that wilaya, a variant must belong to its product, the product must be `active`, and a piece line may not exceed `stock_qty`. Each of those has a per-line message the form can show against the right line.
- **Server actions return a typed result**, `{ ok: true, orderNumber }` or `{ ok: false, errors }`, and never throw a raw error at the customer. Error values are message keys (`"errors.invalidPhone"`, or `"errors.lineStock|name=Robe midi|available=2"` with the params after the first `|`), so the server stays locale-free and the client renders them with `t()`.
- **Checkout validates stock and never decrements it.** Placing an order leaves `variant.stock_qty` untouched: the decrement happens later, when the owner confirms the order from the admin. That decision is settled — see *Stock moves at `confirmed`, and nowhere else* below — and it is deliberately not made here, because a `pending` cash-on-delivery order is not yet a sale.
- **Pickup deadline.** A pickup order gets `pickup_deadline = created_at + 48 h`; a delivery order keeps it NULL, and the CHECK constraints enforce both directions (a delivery order must have wilaya + commune + address and no deadline; a pickup order must have a deadline and none of the three).
- **Every new order is `pending`.** There is no path, anywhere, that creates a `confirmed` order.

## Money

All amounts are DZD stored as integer centimes: `price_dzd`, `unit_price_dzd`, `subtotal_dzd`, `shipping_dzd`, `total_dzd`, `stopdesk_price_dzd`. 2 500 DA is `250000`. This holds in the DB, in server actions, in the cart state and in zod schemas (`z.number().int().nonnegative()`). Formatting happens only at the render edge with `formatDzd(centimes, locale)` from `src/lib/money.ts`: whole dinars rounded to the nearest dinar, U+202F between the thousands, U+00A0 before the currency sign, Western digits in both locales, `4 500 DA`. It is built by hand without `Intl.NumberFormat`, because the browser's ICU decides what Intl prints (Chromium 149 gave `4.500 د.ج.` for `ar-DZ`), and the same function runs on the server and in the cart. The currency sign comes from `CURRENCY_SYMBOL` in that file, `DA` for both `fr` and `ar` until the owner decides on /ar; change it there and nowhere else. In JSX a price goes through `<Price>` (`src/components/price.tsx`, a `<bdi>`); inside a translated sentence it goes through `formatDzdInText`, which wraps it in U+2068 / U+2069 isolation marks. `formatDzdParts` returns sign, number, currency and a screen-reader label for a large price with a smaller currency sign. Counts and percentages on `/admin/chiffres` use `formatCount` / `formatPercent` from the same file. `npm run test:money` fails on a plain space in an amount or a date and on any other formatter in `src/`. Admin forms take whole dinars and convert with `toCentimes()` once, at the boundary. Never `parseFloat` a price, never multiply floats.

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

**One screenshot has to be enough.** Everything is visible at once — no accordion, no tab, no "see details" link, no client-side fetching: the order number as the most prominent, selectable element; the status and, for a pending order, the plain statement that the shop will telephone to confirm (never wording that suggests the order is confirmed or paid); for pickup the 2nd floor, the mall and city, the store number (still the "à confirmer" placeholder from `boutique.storeNumber` — never invent one) and the pickup deadline as an absolute date and time from `formatDateTime` ("À retirer au plus tard le mardi 8 décembre 2026 à 18:00"); for delivery the wilaya, commune, address and shipping cost; the items with quantity and unit price, then subtotal, shipping and total; the shop's phone. On a 360 px screen the first card already carries the number, the deadline or the address, and the total. Adding a fold, a "détails" toggle or a second page to this screen is a regression.

**The number alone opens nothing.** Order numbers are sequential and guessable, so the page shows an order only in two cases: the visitor's own browser carries the httpOnly, `sameSite=lax`, secure-in-production cookie whose per-order token matches `order.lookup_token` (a NULL token matches nothing, ever); or she gives the phone number the order was placed with, checked against the order's customer. One generic error for a wrong number and a wrong phone alike — never reveal whether an order number exists — plus a distinct message when the best-effort, process-local attempt throttle trips. Both states are `robots: noindex`. `/[locale]/commande` (no segment, linked from the footer) is the entry point for a customer who has her number on paper: it validates the SHAPE only, touches no database, and redirects to `/[locale]/commande/<number>` where the phone is still asked — identically for a real and an invented number. Never let a screen skip that phone step, do not e-mail or SMS the link, and do not put the token in the URL.

## Customers

- Identity is the normalized phone (`0XXXXXXXXX`, `customer.phone` unique). No accounts, no passwords, no e-mail field required. Checkout looks the customer up by that normalised phone: an existing row is reused (so her orders stay under one customer), and her first name, last name and — on a delivery order — wilaya, commune and address are refreshed from what she just typed, because the newest order is the freshest address we have.
- `marketing_consent` is boolean, default `false`, and the checkbox is never pre-ticked. **The order must go through without it**, and nothing about it may block or nag. When she ticks it, set `marketing_consent = true` and stamp `marketing_consent_at`. Checkout only ever **grants** consent: an unticked box on a later order is not an express withdrawal and must never flip a `true` back to `false`. Withdrawal is a deliberate act, handled from the admin. A customer with `marketing_consent = false` must never be contacted for promotions (loi 18-05 requires prior express consent, see `dz-ecommerce`). `notes` is free text for the owner only.
- `order.source` (pgEnum `order_source`): `web` for site checkouts, `instagram`, `tiktok`, `walk-in` for orders the owner enters by hand in admin.

## Stock moves at `confirmed`, and nowhere else

Settled in phase 4, and asked for by the owner. `variant.stock_qty` changes on exactly two edges of the status machine:

- **`pending → confirmed` decrements**, by the quantity of every line that has a variant. This is the only decrementing edge in the codebase.
- **Cancelling from `confirmed`, `ready_for_pickup` or `shipped` gives the units back.** Cancelling a `pending` order moves nothing, because nothing was ever taken.
- `ready_for_pickup`, `picked_up`, `shipped` and `delivered` move nothing at all: the goods left the shelf at `confirmed`.
- Friperie lots have no variant and therefore no stock movement, ever.

**Why not at checkout.** The same dress hangs on a rail in Bab Ezzouar and can be sold over the counter without this system hearing about it, so `stock_qty` is an estimate and never the truth. Decrementing at `pending` would dress that estimate up as a reservation: a walk-in customer refused a piece that is physically on the rail, and every fake cash-on-delivery order — there are some, nobody pays up front — blocking real stock for hours. At `confirmed` the owner has phoned the customer *and* can look at the rail, which is the only moment the number can be made to mean something.

Consequences, all deliberate: two `pending` orders may both want the last piece, and the board warns her so she settles it on the phone. Do not turn this into a reservation at checkout, and do not add a decrement anywhere else. The decrement is a guarded conditional `UPDATE` inside the same transaction as the status change, so a piece that sold out in the meantime refuses the confirmation instead of driving stock negative; the `stock_qty >= 0` CHECK is the backstop under it. Every movement is written into the `order_event` note, so the audit trail says what left the shelf and when.

## Admin (phase 4, in force)

- Lives at `/admin`, outside `[locale]`, in its own root layout `src/app/(admin)/admin/layout.tsx`. The middleware matcher already excludes `/admin` from locale prefixing.
- French only. Still no hardcoded strings: admin text lives under the `admin` namespace of `messages/fr.json` **and** `messages/ar.json`, with the same French text in both — the admin does not translate, but the two key trees must stay identical, and the tooling checks it.
- Authentication is Auth.js with the credentials provider, one owner account, no registration and no second user. (Lucia was the alternative; it is discontinued, don't reopen it.) The account comes from `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH` with `AUTH_SECRET`; `npm run admin:password` prints all three to paste into `.env.local`.
- **Every admin page starts with `await requireAdmin()` in the page itself**, not only in the layout, and exports `dynamic = "force-dynamic"` plus `robots: { index: false, follow: false }`. No `generateStaticParams`; `next build` must succeed with no database. **Every server action starts with `await requireAdmin()` as its first statement**, before the input is even read: a `"use server"` export is a public HTTP endpoint, and the layout's session check does not protect it.
- Phone-first: one column, tap targets of at least 44 px, no horizontal overflow at 320 px, actions reachable with a thumb. The owner runs this from her phone, standing in the shop.
- Server actions never throw at the owner and never return a French sentence: they return `{ ok: false, error: "<message key>" }` and the UI renders the key. A thrown action shows her the Next.js error overlay mid-phone-call.

### The four sections and what each is for

| Route | For |
|---|---|
| `/admin` | The orders board. Every order by status, `pending` first: the list she works through on the phone, with a `tel:` link and a WhatsApp link per order, the status buttons the machine allows, and the stock warning when two pending orders want the same piece. |
| `/admin/leads` | The customer list. Name, phone, number of orders, total spent, last contact and the consent flag, searchable by name or phone, filterable by consent, exportable to CSV. |
| `/admin/produits` | The catalogue. Both kinds in one list with image, name, price, kind badge, active flag and — for a piece — total stock; search by name, filter by kind, toggle `active` from the list. Two separate creation forms and an edit route that opens the right one. |
| `/admin/chiffres` | Exactly five numbers: orders this month, revenue this month, pending orders, cancellation rate, pickup vs delivery split. Keep it five. |

### `/admin/leads` and loi 18-05

- Aggregates are computed in SQL, in one query — never N+1. **"Total spent" counts orders that are neither `pending` nor `cancelled`**, the same population `/admin/chiffres` sums for revenue, so the two screens cannot disagree; the screen says so in a caption. "Last contact" is the most recent order's `created_at`.
- The consent filter (all / consent given / no consent) travels in a URL search param, so it survives a reload and can be linked.
- **A customer without consent carries a legible worded badge next to her name saying commercial messages are not allowed** — in the list and anywhere else she appears. Not a subtle grey icon. Loi 18-05 forbids electronic prospection without prior express consent, so one line of context explains that this is a legal limit and not a technical one. Consent is granted at checkout and withdrawn only from the admin; an unticked box on a later order never flips a `true` back.
- **The CSV export follows the active filter**, so exporting "consent given" yields exactly the file she may legally use for prospection — and the UI says that next to the button. The route starts with `requireAdmin()`. The file is UTF-8 **with a BOM** (Excel on Windows), `\r\n` line endings, `;` separators, every field quoted, embedded quotes escaped, and **every field starting with `=`, `+`, `-`, `@`, tab or CR prefixed with a single quote** so a customer called `=cmd|…` cannot become a formula in her spreadsheet. Amounts are exported in whole DZD, not centimes, and the header says so. The filename carries the date.

### `/admin/produits`

- **A product is deactivated, never deleted.** There is no delete, and the UI says why: a deactivated product disappears from the shop and keeps its order history. `order_item` already froze the name and price, but the row itself is referenced with `on delete restrict`.
- **Two genuinely separate forms**, on their own routes — `/admin/produits/nouveau/lot` and `/admin/produits/nouveau/piece` — never one form with fields that hide depending on kind. A lot form has no size, no colour and no stock anywhere on it; a piece form has brand, category and a variant editor (rows of size × colour × stock, with the unique `(product, size, colour)` rule enforced before saving). `/admin/produits/[id]` opens whichever form the product's kind calls for.
- zod schemas are discriminated on `kind`, and the action enforces the lot/piece field exclusivity itself, so the database CHECK can never be the thing that fails.
- **The slug is generated from `name_fr`** (lowercase, accents stripped, spaces to hyphens), made unique with a `-2`, `-3` … suffix, and **never changes on edit**: a changed slug breaks the link a customer already has.
- Price is entered in whole DZD and stored in centimes through `toCentimes()`. Never a float.

### Photos: downscaled in the browser, stored outside `public/`

- The owner photographs clothes with her phone: 3 to 8 MB JPEGs in any aspect ratio. **A client component draws the chosen file to a `<canvas>` at a maximum edge of about 1600 px and exports `image/jpeg` at ~0.82 quality before uploading.** That is why no server-side image library exists in this project and none may be added — there is no `sharp`, and adding one would be undoing this decision. EXIF orientation is handled with `createImageBitmap(file, { imageOrientation: "from-image" })`, with a graceful fallback where that option is missing.
- **Server-side validation is mandatory anyway**, because the client is not trusted: the body is capped at about 2 MB, only `image/jpeg`, `image/png` and `image/webp` are accepted, and the **magic bytes are verified** rather than the declared MIME type. A rejection is a clear French message.
- Files are written to `storage/products/` — **outside `public/`**, and gitignored — with a generated, unguessable filename (`crypto.randomUUID()` plus the right extension), never the name the file arrived with. A runtime write into the build's static folder is fragile; this is not that.
- They are served by our own route handler at `/media/products/<file>`, which streams the file with the right content type and a long cache header and rejects anything that is not a plain generated filename: no `..`, no slashes, no absolute paths. `product_image.url` stores `/media/products/<file>`, and the seeded `/images/products/*.svg` rows keep working unchanged.
- Images can be reordered (`position`) and removed. Removing an image deletes the database row; the file on disk may stay, because an orphan file is harmless and a wrong delete is not.

## Do not build (ask first, the answer is probably no)

User accounts, wishlist, reviews, discount codes, e-mail sending, subscriptions, multilingual admin, chat widget, AI features, payment integration, multi-vendor, automatic order confirmation, stock reservation at checkout, deleting a product.

**No server-side image library.** There is no `sharp` and none may be added: photos are downscaled in the owner's browser before they are uploaded (see *Photos* above). Adding one would quietly undo that decision.

**The Yalidine integration is half a case.** `npm run sync:dz` — the read-only geography refresh — is built. Parcel creation, labels, status polling and any `src/lib/shipping/` module are not, and are attached to no phase; don't start them as a side effect of another task, and don't leave a stub or a client behind "for later". See `dz-ecommerce` for the key model they have to be built on, and note that even the sync has never actually run: this machine has no Yalidine credentials.

## Design tokens (ronde 3, in force)

`DESIGN.md` is the source, `src/app/globals.css` follows it: a new value goes into `DESIGN.md` first. Use the token classes, never a hex value or a Tailwind default colour in a component.

- Ground and surfaces: `chaux` (page ground, text on a green button), `chaux-ombree` (panels, sheets, chosen tab), `filet` (hairlines, empty photo slot; decoration, no contrast requirement), `ligne` (edge of a field, a choice or a secondary button, 3:1).
- Text: `encre` (all text and prices), `pierre` (secondary text, hints, unchosen tab).
- `feuille`, `feuille-fonce`, `feuille-pale`: the one action colour (Vert sapin; the token names stayed from ronde 0). Main button, link, chosen option, focus ring. Never a status.
- `mimosa`, `mimosa-rand`: the floor tile only. `FloorTile` (24 or 40 px, digit 2, `aria-hidden`) stands only next to words about the real shop: the shop block on the home page, "Retrait en boutique" in checkout, the pickup deadline on the confirmation, step 2 of the directions, "Retrait" in the admin. Never in the header, the sidebar or the app icon. It is not on a live screen yet (rounds 8, 11, 13).
- `bleu-fait`, `bleu-pale`: status done (Retirée, Livrée), with a check mark and a word.
- `rouge`, `rouge-pale`: an error in a form, nothing else. A destructive button ("Annuler") is `encre`, not red. A notice that must stand out gets an `encre` border, not a colour.
- Radius scale: `rounded-label` 4, `rounded-tile` 6, `rounded-control` 8, `rounded-card` 12, `rounded-ticket` 16, `rounded-sheet` 24, `rounded-full` for the main button. `text-xs` is 13 px: nothing smaller.
- `npm run contrast` measures every pair the code uses; a new pair goes into `scripts/gates/contrast.ts`.

## i18n and RTL

- Every visible string comes from `messages/fr.json` and `messages/ar.json` via `useTranslations` / `getTranslations`. Add the key to both files in the same change. No string literals in JSX, including aria-labels and placeholders.
- `fr` is the default, `ar` is RTL: the root layout renders `<html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>`.
- The brand is never translated. "Boutique d'Élégance Hollandaise" is a claim of Dutch origin, so `common.brand` is the same Latin string in `fr.json` and `ar.json`, and the Arabic pages carry `common.brandSubtitle` (an Arabic subtitle) underneath instead of a translated name. In the DOM — header, footer, home heading, footer copyright — the brand is rendered through `src/components/brand-name.tsx`, a `<bdi dir="ltr" lang="fr">`, so the apostrophe and punctuation don't reorder inside the RTL line while the element still aligns to the start of that line; `dir` goes on the brand element itself, never on the surrounding block (that would left-align it on `/ar`). `metadata.title`, `metadata.titleTemplate` and `og:title` are plain text with no markup possible, so on `/ar` the `<title>` simply starts with the Latin brand — that is intended. The Arabic subtitle stays RTL, keeps `rtl:tracking-normal`, and never gets positive letter-spacing.
- Tailwind: logical utilities only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `rounded-s-`, `border-e`). `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right` are bugs in this codebase. Directional icons (arrows, chevrons) get `rtl:-scale-x-100`.
- Fonts: Noto Kufi Arabic for both scripts, as our own subsets in `src/fonts/` loaded with `next/font/local` (`src/fonts/index.ts`). Never `next/font/google` and never an external font server: the files Google serves have no U+202F, the narrow no-break space in `4 500 DA`. `latinFont` (17 KB, with U+202F, U+00A0, U+2212 and the digits) exposes `--font-latin`; `arabicFont` (30 KB, the Arabic block, no digits) exposes `--font-arabic`. Both have `preload: false`, `display: "optional"` and `adjustFontFallback: false` (the generated Arial fallback would sit between the two families, and Arial has Arabic glyphs on Windows). `src/app/globals.css` derives `--font-sans` from `--font-active`, set per `html[lang]` (`fr` -> `--font-latin` only, so `/fr` never downloads Arabic; `ar` -> `--font-arabic, --font-latin`, so digits and U+202F come from the Latin file). The storefront root layout puts both variables on `<html>`; the admin and the login layout only `latinFont.variable` (French only). A new root layout must do the same, or it silently falls back to the system font. Never declare a font with `variable: "--font-sans"`. Keep `preload: false` on both: a Windows build never preloads (next 15.5.29 matches the font loader with a forward-slash path, vercel/next.js#102771) while a Linux build would, and a measured preload made the first paint 56 to 184 ms later on all eight measured pages (`design/ronde-3/vervolg.md`). So on a slow line the first visit shows the system font and the next page Noto Kufi Arabic from the cache; `display: "optional"` means nothing jumps. A new character in the messages must exist in the font files: change the ranges in `scripts/fonts/subset.py` and rebuild them.
- Links use `Link` from `src/i18n/navigation.ts`, never `next/link`, so the locale prefix is kept.
- Numbers and dates: amounts, counts and percentages through `src/lib/money.ts`, dates through `src/lib/dates.ts`. Never `Intl.NumberFormat`, `toLocaleString`, or next-intl's `format.number` / `format.dateTime` in a component; `npm run test:money` rejects them. `src/lib/dates.ts` uses Intl only to read the year, month, day, hour and minute in Africa/Algiers as numbers, and writes the date from its own tables with U+00A0 between the words: `6 décembre 2026`, `1er janvier 2027`, `dimanche 6 décembre 2026 à 18:00`, and on /ar the Algerian month names of CLDR `ar-DZ` (جانفي، فيفري ...), `الأحد، 6 ديسمبر 2026 في 18:00`. 24-hour clock in both languages. The output is the same on the server and in the browser. A deadline is always shown as an absolute date and time: a customer reads her confirmation again days later, and "in 2 days" would be wrong by then. Deadlines are computed in code (`pickupDeadline()` in `src/lib/checkout/pricing.ts`), never in the formatter. `src/i18n/request.ts` still pins `timeZone: "Africa/Algiers"` for whatever next-intl formats itself (relative times on the orders board).

## Privacy

No third party receives personal data. No Google Analytics, Vercel Analytics, Sentry, cloud LLM calls, external image CDNs, external scripts, iframes or embeds. Analytics, if any, is self-hosted Umami in a separate container on our own infrastructure. Every request from the visitor's browser goes to our origin. If a change adds an external hostname to `next.config.ts` images or a `<script src>` to a page, it is wrong.
