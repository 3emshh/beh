/**
 * npm run sync:dz — refresh the `wilaya` and `commune` tables from Yalidine.
 *
 *   npm run sync:dz               applies the changes
 *   npm run sync:dz -- --dry-run  fetches, reports, writes NOTHING
 *   npm run sync:dz -- --help
 *
 * ---------------------------------------------------------------------------
 * What it does, and the three things it will never do
 * ---------------------------------------------------------------------------
 * It performs exactly two GET requests (paginated): Yalidine's `/wilayas` and
 * `/communes`. From them it upserts our two reference tables. That is all.
 *
 *   1. It NEVER creates, updates or deletes a parcel. There is no POST, PATCH
 *      or DELETE anywhere in this file — geography is read, nothing is written
 *      to the carrier.
 *   2. It NEVER sends customer data. The only outbound bytes are the two
 *      credential headers and the pagination query string. No name, no phone,
 *      no address, no order leaves this machine.
 *   3. It NEVER touches `shipping_rate.active`. Commercial availability — "we
 *      sell delivery to this wilaya, at a price we stand behind" — is the
 *      owner's decision, not the carrier's. Yalidine saying it serves
 *      Tamanrasset does not mean we have a tariff for Tamanrasset, and a sync
 *      that opened destinations by itself would sell deliveries at the seed's
 *      invented placeholder prices, out of the owner's own margin. So the
 *      launch's Alger-only commercial opening survives every sync. Note there is
 *      no admin screen writing either coverage flag yet: opening a destination
 *      is a manual `update shipping_rate set active = true` today, and the
 *      safeguard here is that this sync cannot open one — not that a screen
 *      could close it again.
 *
 * ---------------------------------------------------------------------------
 * The key model (settled, do not reopen — see the dz-ecommerce skill)
 * ---------------------------------------------------------------------------
 * Yalidine's own identifier keys everything shipping-related. Migration 0002
 * added `wilaya.yalidine_id` and `commune.yalidine_id` (nullable integers, each
 * with a unique index that tolerates NULL, since PostgreSQL treats NULLs as
 * distinct in a UNIQUE index). Our administrative codes — `wilaya.code`,
 * `commune.code` — stay exactly as they are: they are the official division,
 * they are what `shipping_rate.wilaya_code` and a customer's address read, and
 * NOTHING shipping-related joins on them. Two columns side by side, no mapping
 * table, no fuzzy reconciliation, and therefore no duplicated communes.
 *
 * So the upsert keys on `yalidine_id`, with ONE exception, the first run:
 * while `yalidine_id` is still NULL everywhere, there is nothing to key on, so
 * a row is adopted by matching its `code` (wilaya: Yalidine's numeric id
 * zero-padded to two characters; commune: its wilaya's code + the name). Every
 * later run keys on `yalidine_id` alone and never looks at `code` again. That
 * asymmetry is deliberate: name matching is exactly the fragile step this key
 * model exists to avoid, so it happens once, on rows we know are the seed's.
 *
 * ---------------------------------------------------------------------------
 * Communes are inserted, wilayas never are
 * ---------------------------------------------------------------------------
 * A commune Yalidine serves that we hold no row for gets INSERTED, with the next
 * free ordinal in its wilaya as `code`. That is the whole reason to run this:
 * the snapshot's commune → wilaya mapping predates the 2019 reform, so 21
 * wilayas have an empty commune list and cannot be offered at checkout at all.
 * `commune.code` is a local reference (wilaya code + ordinal, never the postal
 * code) that nothing shipping-related joins on, so minting one is filling in the
 * same kind of key the snapshot already carries.
 *
 * A WILAYA is never inserted, only reported. `wilaya.code` is the official
 * division fixed by the Journal officiel, and minting one from a carrier's
 * identifier would write the carrier's map into the column that means the
 * state's map.
 *
 * ---------------------------------------------------------------------------
 * The other half of that insert: the stale row must be CLOSED
 * ---------------------------------------------------------------------------
 * The snapshot files a commune under its PRE-2019 parent — In Guezzam sits under
 * Tamanrasset as `11004`, because it was Tamanrasset's until wilaya 58 existed.
 * Yalidine returns it under `wilaya_id: 58`, so first-run adoption looks for
 * `58:inguezzam`, misses, and inserts `58001 In Guezzam`. Correct, and the whole
 * point — but it leaves `11004` behind, still active, still offered at checkout
 * under a wilaya code Yalidine would reject on the parcel. The same commune,
 * pickable twice, one of the two wrong.
 *
 * So a local commune that ended the run with no Yalidine row at all — no
 * `yalidine_id`, and no remote row claimed it — is DEACTIVATED, not deleted:
 * `order.commune` is a name copy, so history is untouched, and `active = false`
 * is the same coverage fact the `is_deliverable` branch already writes. Closing
 * it is what stops the duplicate being ordered.
 *
 * That deactivation is SKIPPED when the fetched commune list looks truncated
 * (see STALE_MIN_RATIO): mass-closing communes because a paginated fetch came
 * back short would empty the checkout, the same reasoning as the empty-wilaya-
 * list guard. In that case the rows are only listed.
 *
 * ---------------------------------------------------------------------------
 * Arabic names: an honest limitation
 * ---------------------------------------------------------------------------
 * Yalidine's `/wilayas` and `/communes` payloads carry a single `name` field,
 * in French. There is no Arabic name in them. So this script refreshes
 * `name_fr` (which is the point — Yalidine's spellings, with their accents, are
 * the only strings its parcel creation accepts) and LEAVES `name_ar` alone
 * rather than overwriting Arabic with French. The lookup is written anyway, in
 * `pickArabicName()` below: the day Yalidine exposes `name_ar`, Arabic names
 * start being refreshed with no further change here.
 *
 * ---------------------------------------------------------------------------
 * Endpoint and header names: verified as far as public sources allow
 * ---------------------------------------------------------------------------
 * Yalidine publishes its API documentation behind a login on
 * https://yalidine.app/, which this machine cannot reach. The base URL
 * (`https://api.yalidine.app/v1`), the paths (`/wilayas`, `/communes`), the
 * auth headers (`X-API-ID`, `X-API-TOKEN`), the envelope
 * (`{ has_more, total_data, data, links }`), the row shapes
 * (`{ id, name, zone, is_deliverable }` for a wilaya;
 * `{ id, name, wilaya_id, wilaya_name, has_stop_desk, is_deliverable, … }` for
 * a commune) and the quota headers (`second-quota-left`, `minute-quota-left`,
 * `hour-quota-left`, `day-quota-left`) below are all read off the unofficial
 * community SDK published on npm as `yalidine` 0.2.1 — NOT off Yalidine's own
 * documentation. Treat them as a well-sourced ASSUMPTION: the first run with
 * real credentials is the test, and `--dry-run` is how to take it. If a call
 * comes back 401 or 404, check these five constants against the account's
 * developer page before changing anything else. Everything the script needs
 * from the payload is read defensively, so an extra field breaks nothing.
 */
import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { commune, wilaya } from "../src/db/schema";

config({ path: [".env.local", ".env"], quiet: true });

// ---------------------------------------------------------------------------
// Yalidine constants — see the header: sourced from the unofficial SDK.
// ---------------------------------------------------------------------------

const API_BASE = process.env.YALIDINE_API_BASE ?? "https://api.yalidine.app/v1";
const WILAYAS_PATH = "/wilayas";
const COMMUNES_PATH = "/communes";

/**
 * Rows per page. Yalidine's own cap is not documented anywhere reachable, so
 * this asks for 1000 and simply follows `has_more` — around 1550 communes fit in
 * two pages, and a smaller server-side cap only means more pages, not a failure.
 */
const PAGE_SIZE = 1000;
/** Hard stop on the pagination loop, so a broken `has_more` cannot spin forever. */
const MAX_PAGES = 20;
/** Polite pause between two pages. Not a retry loop: see fetchPage(). */
const PAGE_DELAY_MS = 400;
/** One request may not hang forever; a sync that never returns is worse than one that fails. */
const REQUEST_TIMEOUT_MS = 20_000;

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const HELP = `
npm run sync:dz — rafraichit les tables wilaya et commune depuis Yalidine.

  npm run sync:dz                 applique les changements
  npm run sync:dz -- --dry-run    interroge Yalidine, affiche ce qui changerait,
                                  n'ecrit rien en base
  npm run sync:dz -- --help       cette aide

Lecture seule cote Yalidine : deux requetes GET (/wilayas et /communes) et rien
d'autre. Aucun colis n'est cree, aucune donnee client n'est envoyee, et
shipping_rate.active n'est jamais modifie : l'ouverture commerciale d'une wilaya
reste une decision de la gerante.
`.trimStart();

type Options = { dryRun: boolean };

function parseArgs(argv: string[]): Options | "help" {
  let dryRun = false;
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") return "help";
    else if (arg === "--dry-run") dryRun = true;
    else throw new Error(`Option inconnue : ${arg}. Lancez « npm run sync:dz -- --help ».`);
  }
  return { dryRun };
}

// ---------------------------------------------------------------------------
// Credentials. This is the path that can actually be tested on a machine with
// no Yalidine account, so it fails loudly and says everything needed to fix it.
// ---------------------------------------------------------------------------

type Credentials = { apiId: string; apiToken: string };

function readCredentials(): Credentials {
  const apiId = process.env.YALIDINE_API_ID?.trim();
  const apiToken = process.env.YALIDINE_API_TOKEN?.trim();
  const missing = [
    ...(apiId ? [] : ["YALIDINE_API_ID"]),
    ...(apiToken ? [] : ["YALIDINE_API_TOKEN"]),
  ];

  if (missing.length > 0) {
    throw new Error(
      [
        `Identifiants Yalidine manquants : ${missing.join(" et ")}.`,
        "",
        "Ce script lit la geographie de Yalidine (les listes /wilayas et /communes)",
        "pour rafraichir les tables wilaya et commune. Il ne cree aucun colis,",
        "n'envoie aucune donnee client, et ne modifie jamais shipping_rate.active.",
        "",
        "Renseignez les deux variables dans .env.local (fichier jamais commite) :",
        "",
        "    YALIDINE_API_ID=...",
        "    YALIDINE_API_TOKEN=...",
        "",
        "Les deux valeurs se trouvent dans l'espace developpeur du compte Yalidine.",
        "Sans elles, aucune synchronisation n'est possible : relancez ensuite",
        "« npm run sync:dz -- --dry-run » pour voir ce qui changerait avant d'appliquer.",
      ].join("\n"),
    );
  }

  return { apiId: apiId!, apiToken: apiToken! };
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

type Envelope<T> = { has_more?: boolean; total_data?: number; data?: T[] };

/** Yalidine's wilaya row. Only these three fields are used. */
type YalidineWilaya = { id: number; name: string; is_deliverable?: boolean };

/** Yalidine's commune row. `has_stop_desk` and the delivery times are ignored. */
type YalidineCommune = {
  id: number;
  name: string;
  wilaya_id: number;
  wilaya_name?: string;
  is_deliverable?: boolean;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * One GET. A non-200 becomes a readable French error and stops the run — there
 * is deliberately NO retry: a 401 will not fix itself, and hammering a carrier
 * that just answered 429 is how an API key gets suspended. The quota headers
 * are printed on 429 so the next attempt can be timed by hand.
 */
async function fetchPage<T>(
  path: string,
  page: number,
  { apiId, apiToken }: Credentials,
): Promise<Envelope<T>> {
  const url = `${API_BASE}${path}?page=${page}&page_size=${PAGE_SIZE}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        "X-API-ID": apiId,
        "X-API-TOKEN": apiToken,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    throw new Error(
      `Yalidine injoignable (GET ${path}, page ${page}) : ${reason}. ` +
        "Verifiez la connexion reseau, puis relancez.",
    );
  }

  if (!response.ok) {
    const body = (await response.text().catch(() => "")).slice(0, 300);
    const hints: Record<number, string> = {
      401: "Identifiants refuses : verifiez YALIDINE_API_ID et YALIDINE_API_TOKEN dans .env.local.",
      403: "Acces refuse : ce compte Yalidine n'a peut-etre pas l'API activee.",
      404: `Chemin introuvable : ${API_BASE}${path} n'existe pas sur cette version de l'API.`,
      429: `Quota depasse. Restant — seconde : ${response.headers.get("second-quota-left") ?? "?"}, minute : ${response.headers.get("minute-quota-left") ?? "?"}, heure : ${response.headers.get("hour-quota-left") ?? "?"}, jour : ${response.headers.get("day-quota-left") ?? "?"}. Attendez avant de relancer (aucune nouvelle tentative automatique).`,
    };
    throw new Error(
      [
        `Yalidine a repondu ${response.status} ${response.statusText} (GET ${path}, page ${page}).`,
        hints[response.status] ?? "Aucune modification n'a ete appliquee.",
        body ? `Reponse : ${body}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }

  try {
    return (await response.json()) as Envelope<T>;
  } catch {
    throw new Error(
      `Reponse illisible de Yalidine (GET ${path}, page ${page}) : ce n'est pas du JSON.`,
    );
  }
}

/** Every page of one list, concatenated. Politely paced, never retried. */
async function fetchAll<T>(path: string, credentials: Credentials, label: string): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    if (page > 1) await sleep(PAGE_DELAY_MS);
    const envelope = await fetchPage<T>(path, page, credentials);
    const batch = Array.isArray(envelope.data) ? envelope.data : [];
    rows.push(...batch);
    console.log(`  ${label} : page ${page}, ${batch.length} ligne(s) (total ${rows.length}).`);
    if (!envelope.has_more || batch.length === 0) return rows;
  }
  throw new Error(
    `Pagination interrompue apres ${MAX_PAGES} pages sur ${path} : ` +
      "Yalidine annonce encore des donnees. Rien n'a ete applique.",
  );
}

// ---------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------

/** Yalidine's numeric wilaya id, zero-padded to our two-character code. */
function padCode(id: number): string {
  return String(id).padStart(2, "0");
}

/**
 * The ONE place an Arabic name is read from a Yalidine payload. Its `/wilayas`
 * and `/communes` rows carry a single French `name` and no Arabic field, so this
 * finds nothing today and `name_ar` is left exactly as the seed wrote it —
 * better an Arabic name from the snapshot than a French one copied over it. The
 * lookup is written anyway, defensively, so the day Yalidine adds `name_ar` the
 * sync starts refreshing Arabic names without another line of code.
 *
 * @returns the new Arabic name, or `undefined` when there is nothing to change.
 */
function pickArabicName(row: object, current: string): string | undefined {
  const candidate = (row as Record<string, unknown>)["name_ar"];
  if (typeof candidate !== "string") return undefined;
  const trimmed = candidate.trim();
  return trimmed === "" || trimmed === current ? undefined : trimmed;
}

/** Case- and accent-insensitive key, for the first-run name match only. */
function nameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "") // strip the combining accents NFD just split off
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function isValidRow(row: { id?: unknown; name?: unknown }): boolean {
  return Number.isInteger(row.id) && typeof row.name === "string" && row.name.trim() !== "";
}

// ---------------------------------------------------------------------------
// Planning: what would change. Computed before anything is written, so
// --dry-run and the real run report the same thing from the same code.
// ---------------------------------------------------------------------------

type Change = { label: string; details: string[] };

type RowUpdate = {
  /** Our administrative code — the row's primary key, and the WHERE of the UPDATE. */
  code: string;
  /**
   * Absent for a stale row: Yalidine never matched it, so stamping an id on it
   * would make every later run key on a fiction. Present everywhere else, so the
   * second run has an id to key on.
   */
  yalidineId?: number;
  nameFr?: string;
  nameAr?: string;
  active?: boolean;
  change: Change;
};

/**
 * A commune Yalidine serves that we do not have a row for — the 21 wilayas the
 * snapshot left with no commune list at all, and the point of running this sync.
 */
type CommuneInsert = {
  code: string;
  wilayaCode: string;
  nameFr: string;
  nameAr: string;
  active: boolean;
  yalidineId: number;
  change: Change;
};

type Plan = {
  wilayaUpdates: RowUpdate[];
  communeUpdates: RowUpdate[];
  communeInserts: CommuneInsert[];
  /**
   * OUR communes that no Yalidine row matched — the pre-2019 leftovers. Closed
   * (`active = false`), never deleted: see the header. This is the bucket the
   * duplicate-commune problem lives in.
   */
  staleCommunes: RowUpdate[];
  /**
   * Stale rows found while the fetched commune list looked truncated: listed,
   * NOT closed. Mass-closing on a short fetch would empty the checkout.
   */
  staleCommunesSkipped: string[];
  /** Yalidine wilayas with no row of ours. Reported, NEVER inserted — see report(). */
  unmatchedWilayas: string[];
  /**
   * The mirror image: OUR wilayas that no Yalidine row resolved to. Never
   * touched by the loop that recomputes `active`, so they are listed here — and
   * closed when they have no commune left to offer, see the pass in buildPlan().
   */
  unclaimedWilayas: string[];
  /** Yalidine communes we cannot even insert, because their wilaya is unknown to us. */
  unmatchedCommunes: string[];
  /** Two Yalidine rows that both wanted the same row of ours. Reported, never guessed at. */
  conflicts: string[];
};

/**
 * A stale commune is only CLOSED when the fetched list is plausibly complete:
 * at least this share of the rows we already hold. A short page, a partial
 * outage or a truncated pagination would otherwise close hundreds of real
 * destinations at once. Same reflex as the empty-wilaya-list guard in run().
 */
const STALE_MIN_RATIO = 0.8;

/**
 * `async` matters: `parseArgs` throws on an unknown option, and a synchronous
 * throw here would escape `main().catch()` at the bottom and print a Node stack
 * trace instead of one French sentence.
 */
async function main(): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed === "help") {
    console.log(HELP);
    return;
  }
  await run(parsed);
}

async function run({ dryRun }: Options): Promise<void> {
  const credentials = readCredentials();

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL n'est pas renseignee (voir .env.example). " +
        "Lancez « npm run db:local » puis relancez.",
    );
  }

  console.log(
    dryRun
      ? "Mode simulation (--dry-run) : lecture de Yalidine, aucune ecriture en base.\n"
      : "Synchronisation depuis Yalidine (lecture seule cote transporteur).\n",
  );

  const client = postgres(databaseUrl, { max: 1 });
  const db = drizzle(client, { schema: { wilaya, commune } });

  try {
    // ----- read Yalidine ---------------------------------------------------
    const remoteWilayas = (
      await fetchAll<YalidineWilaya>(WILAYAS_PATH, credentials, "wilayas")
    ).filter(isValidRow);
    const remoteCommunes = (
      await fetchAll<YalidineCommune>(COMMUNES_PATH, credentials, "communes")
    ).filter(isValidRow);

    if (remoteWilayas.length === 0) {
      throw new Error(
        "Yalidine a repondu avec une liste de wilayas vide. " +
          "Rien n'a ete applique : une liste vide effacerait la couverture.",
      );
    }

    console.log(
      `\nRecu de Yalidine : ${remoteWilayas.length} wilaya(s), ${remoteCommunes.length} commune(s).\n`,
    );

    // ----- read our tables -------------------------------------------------
    const localWilayas = await db
      .select({
        code: wilaya.code,
        nameFr: wilaya.nameFr,
        nameAr: wilaya.nameAr,
        active: wilaya.active,
        yalidineId: wilaya.yalidineId,
      })
      .from(wilaya);
    const localCommunes = await db
      .select({
        code: commune.code,
        wilayaCode: commune.wilayaCode,
        nameFr: commune.nameFr,
        nameAr: commune.nameAr,
        active: commune.active,
        yalidineId: commune.yalidineId,
      })
      .from(commune);

    const plan = buildPlan({ remoteWilayas, remoteCommunes, localWilayas, localCommunes });

    report(plan, { dryRun });

    if (dryRun) {
      console.log("Simulation terminee : rien n'a ete ecrit en base.");
      return;
    }

    await apply(db, plan);
    console.log("Synchronisation appliquee.");
    console.log(
      "shipping_rate.active n'a pas ete touche : l'ouverture commerciale d'une wilaya reste une decision de la gerante.",
    );
  } finally {
    await client.end();
  }
}

type LocalWilaya = {
  code: string;
  nameFr: string;
  nameAr: string;
  active: boolean;
  yalidineId: number | null;
};

type LocalCommune = {
  code: string;
  wilayaCode: string;
  nameFr: string;
  nameAr: string;
  active: boolean;
  yalidineId: number | null;
};

/**
 * Work out every change, without writing anything. `--dry-run` and the real run
 * both call this, so what the simulation prints is exactly what the run applies.
 *
 * Communes are planned FIRST, because a wilaya's `active` flag depends on them:
 * a wilaya may only be offered at checkout when the customer has a commune to
 * pick, and that stays true after the sync.
 */
function buildPlan({
  remoteWilayas,
  remoteCommunes,
  localWilayas,
  localCommunes,
}: {
  remoteWilayas: YalidineWilaya[];
  remoteCommunes: YalidineCommune[];
  localWilayas: LocalWilaya[];
  localCommunes: LocalCommune[];
}): Plan {
  const plan: Plan = {
    wilayaUpdates: [],
    communeUpdates: [],
    communeInserts: [],
    staleCommunes: [],
    staleCommunesSkipped: [],
    unmatchedWilayas: [],
    unclaimedWilayas: [],
    unmatchedCommunes: [],
    conflicts: [],
  };

  /** The wilaya codes we hold, so a commune is never inserted against a missing FK. */
  const knownWilayaCodes = new Set(localWilayas.map((w) => w.code));

  /**
   * Next free 3-digit ordinal per wilaya, for the codes of communes we insert.
   *
   * `commune.code` is a LOCAL reference — wilaya code + ordinal, e.g. "16001"
   * Alger Centre — and it never was the official postal code (Alger Centre's is
   * 16000). It comes from `algerian-geo`'s `post_code` field, which is an
   * ordinal despite the name, and nothing shipping-related joins on it: the real
   * identity of a synced commune is its `yalidine_id`. So minting the next free
   * ordinal in the wilaya for a commune Yalidine has and we do not is not
   * inventing an official code — it is filling in the same kind of local
   * reference the snapshot already holds, and it is the only way the 21 wilayas
   * with an empty commune list ever get one. Allocating above the highest
   * existing ordinal keeps the new codes clear of the snapshot's.
   */
  const nextOrdinal = new Map<string, number>();
  for (const local of localCommunes) {
    const ordinal = Number(local.code.slice(2));
    if (!Number.isInteger(ordinal)) continue;
    nextOrdinal.set(local.wilayaCode, Math.max(nextOrdinal.get(local.wilayaCode) ?? 0, ordinal));
  }
  function mintCommuneCode(wilayaCode: string): string | null {
    const next = (nextOrdinal.get(wilayaCode) ?? 0) + 1;
    if (next > 999) return null; // 999 communes in one wilaya: not a real case, but not a crash either.
    nextOrdinal.set(wilayaCode, next);
    return `${wilayaCode}${String(next).padStart(3, "0")}`;
  }

  // -------------------------------------------------------------------------
  // Communes
  // -------------------------------------------------------------------------
  const communeByYalidineId = new Map(
    localCommunes.filter((c) => c.yalidineId !== null).map((c) => [c.yalidineId as number, c]),
  );

  /**
   * FIRST-RUN ADOPTION ONLY: wilaya code + accent-insensitive name. Name
   * matching is the fragile step this whole key model exists to avoid, which is
   * exactly why it happens once, against rows whose `yalidine_id` is still NULL
   * — the seed's rows. From the second run on, `communeByYalidineId` answers and
   * this index is never consulted for those rows again.
   *
   * A normalised name shared by two communes of the same wilaya is stored as
   * `null`: ambiguous, so nothing is adopted and the Yalidine row is reported
   * instead of guessed at.
   */
  const adoptableCommuneByName = new Map<string, LocalCommune | null>();
  for (const local of localCommunes) {
    if (local.yalidineId !== null) continue;
    const key = `${local.wilayaCode}:${nameKey(local.nameFr)}`;
    adoptableCommuneByName.set(key, adoptableCommuneByName.has(key) ? null : local);
  }

  /** The local row a Yalidine commune resolves to, by either of the two keys. */
  const resolveCommune = (remote: YalidineCommune): LocalCommune | null => {
    const wilayaCode = Number.isInteger(remote.wilaya_id) ? padCode(remote.wilaya_id) : null;
    return (
      communeByYalidineId.get(remote.id) ??
      (wilayaCode ? adoptableCommuneByName.get(`${wilayaCode}:${nameKey(remote.name.trim())}`) : null) ??
      null
    );
  };

  /**
   * PASS ONE, resolve only: which of our rows each Yalidine commune points at.
   *
   * Two passes and not one, because "ambiguous" can only be known once every
   * remote row has been looked at. Deciding inside a single loop meant the FIRST
   * of two claimants was already planned and written by the time the second one
   * revealed the ambiguity — while the report said neither had been. And since
   * `yalidine_id` is the key from the second run on, that wrong adoption would
   * never have been revisited or reported again.
   */
  const communeClaims = new Map<string, number[]>();
  for (const remote of remoteCommunes) {
    const local = resolveCommune(remote);
    if (!local) continue;
    const claims = communeClaims.get(local.code);
    if (claims) claims.push(remote.id);
    else communeClaims.set(local.code, [remote.id]);
  }

  /** Codes two or more Yalidine rows both wanted: nothing is written for either. */
  const ambiguousCommuneCodes = new Set<string>();
  for (const [code, ids] of communeClaims) {
    if (ids.length < 2) continue;
    ambiguousCommuneCodes.add(code);
    const local = localCommunes.find((c) => c.code === code);
    plan.conflicts.push(
      `commune ${code} « ${local?.nameFr ?? "?"} » : les ids Yalidine ${ids.join(", ")} y correspondent tous. Aucun n'est ecrit.`,
    );
  }

  /** Commune code -> the `active` it will carry after this run. Feeds wilaya coverage below. */
  const communeActiveAfter = new Map<string, boolean>();
  for (const local of localCommunes) communeActiveAfter.set(local.code, local.active);
  /** Wilaya code -> how many ACTIVE communes this run adds to it. */
  const insertedCommunesPerWilaya = new Map<string, number>();

  // PASS TWO: plan. Ambiguous codes are skipped before anything at all happens
  // to them, side effects included, so the report's "aucun n'est ecrit" is true.
  for (const remote of remoteCommunes) {
    const name = remote.name.trim();
    const wilayaCode = Number.isInteger(remote.wilaya_id) ? padCode(remote.wilaya_id) : null;
    const local = resolveCommune(remote);
    if (local && ambiguousCommuneCodes.has(local.code)) continue;

    if (!local) {
      /**
       * Yalidine serves a commune we have no row for. THIS is what closes the
       * snapshot's gap, so it is an INSERT, not a warning — as long as we hold
       * the wilaya it belongs to, because `commune.wilaya_code` is a foreign key.
       */
      if (!wilayaCode || !knownWilayaCodes.has(wilayaCode)) {
        plan.unmatchedCommunes.push(
          `${wilayaCode ?? "??"} ${name} (id Yalidine ${remote.id}) — wilaya inconnue chez nous`,
        );
        continue;
      }
      const code = mintCommuneCode(wilayaCode);
      if (!code) {
        plan.unmatchedCommunes.push(
          `${wilayaCode} ${name} (id Yalidine ${remote.id}) — plus de code disponible dans cette wilaya`,
        );
        continue;
      }
      /**
       * `name_ar` is NOT NULL and Yalidine sends no Arabic name, so a new commune
       * carries its French name in both columns. Deliberate: the /ar checkout
       * then shows one commune in Latin script, which is a far smaller problem
       * than a wilaya the customer cannot order from at all. Fixing those names
       * is a translation pass over `commune` where `name_ar = name_fr`.
       */
      const nameAr = pickArabicName(remote, "") ?? name;
      const active = typeof remote.is_deliverable === "boolean" ? remote.is_deliverable : true;
      plan.communeInserts.push({
        code,
        wilayaCode,
        nameFr: name,
        nameAr,
        active,
        yalidineId: remote.id,
        change: {
          label: `${code} ${name}`,
          details: [
            `nouvelle commune (wilaya ${wilayaCode}, id Yalidine ${remote.id})`,
            active ? "active" : "inactive (non desservie)",
            nameAr === name ? "nom ar = nom fr (Yalidine n'en fournit pas)" : `nom ar « ${nameAr} »`,
          ],
        },
      });
      communeActiveAfter.set(code, active);
      insertedCommunesPerWilaya.set(
        wilayaCode,
        (insertedCommunesPerWilaya.get(wilayaCode) ?? 0) + (active ? 1 : 0),
      );
      continue;
    }

    /**
     * Yalidine has re-filed an already-adopted commune under another wilaya.
     *
     * From the second run on, `yalidine_id` answers whatever wilaya Yalidine now
     * files the row under, so this difference produced no update, no conflict and
     * no report line at all: the commune stayed offered at checkout under a
     * `wilaya_code` Yalidine would reject on the parcel — the exact duplicate /
     * wrong-parent problem this key model exists to prevent, solved on the first
     * run only.
     *
     * It is REPORTED, never applied. `commune.code` is wilaya-prefixed (see
     * `mintCommuneCode`), so moving the row would break that invariant and the
     * ordinal allocator with it. The `continue` skips the name and coverage
     * writes too, so "rien n'est ecrit" is literally true — the same treatment an
     * ambiguous match gets.
     */
    if (local.yalidineId !== null && wilayaCode !== null && wilayaCode !== local.wilayaCode) {
      plan.conflicts.push(
        `commune ${local.code} « ${local.nameFr} » (id Yalidine ${remote.id}) : Yalidine la rattache maintenant a la wilaya ${wilayaCode}, chez nous ${local.wilayaCode}. Rien n'est ecrit — a corriger a la main.`,
      );
      continue;
    }

    const details: string[] = [];
    if (local.yalidineId === null) details.push(`yalidine_id -> ${remote.id} (premiere adoption)`);
    const nameFr = local.nameFr === name ? undefined : name;
    if (nameFr) details.push(`nom fr « ${local.nameFr} » -> « ${nameFr} »`);
    const nameAr = pickArabicName(remote, local.nameAr);
    if (nameAr) details.push(`nom ar « ${local.nameAr} » -> « ${nameAr} »`);

    /**
     * Coverage. `commune.active` means "the customer may pick this commune at
     * checkout", so a destination Yalidine does not serve is closed here, and
     * one it serves again is reopened. `shipping_rate.active` stays untouched:
     * that flag is the price the owner stands behind, not the carrier's map.
     */
    const active =
      typeof remote.is_deliverable === "boolean" && remote.is_deliverable !== local.active
        ? remote.is_deliverable
        : undefined;
    if (active !== undefined) {
      details.push(active ? "active -> true (desservie)" : "active -> false (non desservie)");
      communeActiveAfter.set(local.code, active);
    }

    if (details.length === 0) continue;
    plan.communeUpdates.push({
      code: local.code,
      yalidineId: remote.id,
      nameFr,
      nameAr,
      active,
      change: { label: `${local.code} ${name}`, details },
    });
  }

  /**
   * The other half of an insert: close the row Yalidine never matched.
   *
   * A commune of ours with no `yalidine_id` that no remote row claimed is almost
   * always the same commune we have just INSERTED under its current wilaya — the
   * snapshot filed it under its pre-2019 parent (In Guezzam as `11004` under
   * Tamanrasset; Yalidine returns it under wilaya 58). Left active it stays
   * pickable at checkout under a `wilaya_code` Yalidine rejects on the parcel,
   * i.e. the same commune offered twice, one of the two wrong. Closing it is what
   * makes the insert safe. Never deleting it is what keeps the history readable:
   * `order.commune` is a name copy, not a foreign key.
   *
   * Runs BEFORE the wilaya coverage count, so a wilaya's `active` is computed on
   * the corrected commune set.
   */
  const remoteListLooksComplete =
    remoteCommunes.length > 0 && remoteCommunes.length >= localCommunes.length * STALE_MIN_RATIO;

  for (const local of localCommunes) {
    if (local.yalidineId !== null) continue;
    if (communeClaims.has(local.code)) continue;
    if (!local.active) continue; // Already closed: nothing to change, nothing to say.

    const label = `${local.code} ${local.nameFr}`;
    if (!remoteListLooksComplete) {
      plan.staleCommunesSkipped.push(label);
      continue;
    }

    plan.staleCommunes.push({
      code: local.code,
      // No yalidineId on purpose: Yalidine never matched this row.
      active: false,
      change: {
        label,
        details: [
          "active -> false (absente des listes Yalidine — commune probablement rattachee a une autre wilaya depuis 2019)",
        ],
      },
    });
    communeActiveAfter.set(local.code, false);
  }

  /** How many communes each wilaya will be able to offer after this run, inserts included. */
  const activeCommunesPerWilaya = new Map(insertedCommunesPerWilaya);
  for (const local of localCommunes) {
    if (!communeActiveAfter.get(local.code)) continue;
    activeCommunesPerWilaya.set(
      local.wilayaCode,
      (activeCommunesPerWilaya.get(local.wilayaCode) ?? 0) + 1,
    );
  }

  // -------------------------------------------------------------------------
  // Wilayas
  // -------------------------------------------------------------------------
  const wilayaByYalidineId = new Map(
    localWilayas.filter((w) => w.yalidineId !== null).map((w) => [w.yalidineId as number, w]),
  );
  /** FIRST-RUN ADOPTION ONLY: Yalidine's numeric id zero-padded to our two-character code. */
  const adoptableWilayaByCode = new Map(
    localWilayas.filter((w) => w.yalidineId === null).map((w) => [w.code, w]),
  );
  const resolveWilaya = (remote: YalidineWilaya): LocalWilaya | null =>
    wilayaByYalidineId.get(remote.id) ?? adoptableWilayaByCode.get(padCode(remote.id)) ?? null;

  // Same two passes as the communes, for the same reason: ambiguity is only
  // knowable once every remote row has been looked at, and the first claimant
  // must not already have been written by then.
  const wilayaClaims = new Map<string, number[]>();
  for (const remote of remoteWilayas) {
    const local = resolveWilaya(remote);
    if (!local) continue;
    const claims = wilayaClaims.get(local.code);
    if (claims) claims.push(remote.id);
    else wilayaClaims.set(local.code, [remote.id]);
  }

  const ambiguousWilayaCodes = new Set<string>();
  for (const [code, ids] of wilayaClaims) {
    if (ids.length < 2) continue;
    ambiguousWilayaCodes.add(code);
    const local = localWilayas.find((w) => w.code === code);
    plan.conflicts.push(
      `wilaya ${code} « ${local?.nameFr ?? "?"} » : les ids Yalidine ${ids.join(", ")} y correspondent tous. Aucun n'est ecrit.`,
    );
  }

  for (const remote of remoteWilayas) {
    const name = remote.name.trim();
    const local = resolveWilaya(remote);

    if (!local) {
      plan.unmatchedWilayas.push(`${padCode(remote.id)} ${name} (id Yalidine ${remote.id})`);
      continue;
    }

    if (ambiguousWilayaCodes.has(local.code)) continue;

    const details: string[] = [];
    if (local.yalidineId === null) details.push(`yalidine_id -> ${remote.id} (premiere adoption)`);
    const nameFr = local.nameFr === name ? undefined : name;
    if (nameFr) details.push(`nom fr « ${local.nameFr} » -> « ${nameFr} »`);
    const nameAr = pickArabicName(remote, local.nameAr);
    if (nameAr) details.push(`nom ar « ${local.nameAr} » -> « ${nameAr} »`);

    /**
     * `wilaya.active` gets its real meaning here, and this is the moment the
     * dz-ecommerce skill was waiting for. Before the sync the flag only said
     * "the snapshot happens to hold a commune list for you", which left the ten
     * wilayas of loi 19-12 closed for a data reason dressed up as a delivery
     * policy. From now on it says the two things that actually decide whether a
     * customer can complete a delivery order: Yalidine serves the wilaya, AND
     * she has a commune to pick in it.
     *
     * `shipping_rate.active` is NOT touched, here or anywhere in this file. The
     * checkout requires both flags, so the owner keeps the last word on selling
     * a destination even when the carrier serves it — which is the point: her
     * tariff for 68 of the 69 wilayas is still the seed's placeholder.
     */
    const hasCommunes = (activeCommunesPerWilaya.get(local.code) ?? 0) > 0;
    const deliverable = typeof remote.is_deliverable === "boolean" ? remote.is_deliverable : true;
    const shouldBeActive = deliverable && hasCommunes;
    const active = shouldBeActive === local.active ? undefined : shouldBeActive;
    if (active !== undefined) {
      details.push(
        active
          ? "active -> true (desservie par Yalidine, liste de communes disponible)"
          : `active -> false (${deliverable ? "aucune commune disponible" : "non desservie par Yalidine"})`,
      );
    }

    if (details.length === 0) continue;
    plan.wilayaUpdates.push({
      code: local.code,
      yalidineId: remote.id,
      nameFr,
      nameAr,
      active,
      change: { label: `${local.code} ${name}`, details },
    });
  }

  /**
   * The wilaya half of the stale-commune pass.
   *
   * A wilaya of ours that no Yalidine row resolved to — or whose claim was
   * ambiguous — never reached the loop above, so its `active` was never
   * recomputed, and unlike a remote-only wilaya it was not even reported.
   * Meanwhile the stale pass may have closed every commune it had. Left active it
   * stays in the checkout dropdown with nothing to pick in it: the customer
   * selects the wilaya and cannot finish, because `placeOrder` requires an active
   * commune inside it.
   *
   * Gated on `remoteListLooksComplete` for the same reason the commune closing
   * is: a short fetch must not close destinations. `shipping_rate.active` is
   * still not touched here — closing a wilaya whose commune list is empty is a
   * data fact, not a commercial decision.
   */
  for (const local of localWilayas) {
    if (wilayaClaims.has(local.code) && !ambiguousWilayaCodes.has(local.code)) continue;
    plan.unclaimedWilayas.push(`${local.code} ${local.nameFr}`);
    if (!local.active) continue;
    if ((activeCommunesPerWilaya.get(local.code) ?? 0) > 0) continue;
    if (!remoteListLooksComplete) continue;
    plan.wilayaUpdates.push({
      code: local.code,
      // No yalidineId on purpose: Yalidine never matched this row.
      active: false,
      change: {
        label: `${local.code} ${local.nameFr}`,
        details: ["active -> false (absente des listes Yalidine, aucune commune a proposer)"],
      },
    });
  }

  return plan;
}

const PREVIEW = 15;

function report(plan: Plan, { dryRun }: { dryRun: boolean }): void {
  const verb = dryRun ? "seraient modifiee(s)" : "modifiee(s)";

  console.log(`Wilayas : ${plan.wilayaUpdates.length} ligne(s) ${verb}.`);
  for (const update of plan.wilayaUpdates.slice(0, PREVIEW)) {
    console.log(`  ${update.change.label} : ${update.change.details.join(", ")}`);
  }
  if (plan.wilayaUpdates.length > PREVIEW) {
    console.log(`  … et ${plan.wilayaUpdates.length - PREVIEW} autre(s).`);
  }

  console.log(`\nCommunes : ${plan.communeUpdates.length} ligne(s) ${verb}.`);
  for (const update of plan.communeUpdates.slice(0, PREVIEW)) {
    console.log(`  ${update.change.label} : ${update.change.details.join(", ")}`);
  }
  if (plan.communeUpdates.length > PREVIEW) {
    console.log(`  … et ${plan.communeUpdates.length - PREVIEW} autre(s).`);
  }

  const added = dryRun ? "seraient ajoutee(s)" : "ajoutee(s)";
  console.log(`\nCommunes : ${plan.communeInserts.length} ligne(s) ${added}.`);
  for (const insert of plan.communeInserts.slice(0, PREVIEW)) {
    console.log(`  ${insert.change.label} : ${insert.change.details.join(", ")}`);
  }
  if (plan.communeInserts.length > PREVIEW) {
    console.log(`  … et ${plan.communeInserts.length - PREVIEW} autre(s).`);
  }

  const closed = dryRun ? "seraient fermee(s)" : "fermee(s)";
  console.log(
    `\nCommunes absentes des listes Yalidine : ${plan.staleCommunes.length} ligne(s) ${closed}.`,
  );
  for (const update of plan.staleCommunes.slice(0, PREVIEW)) {
    console.log(`  ${update.change.label} : ${update.change.details.join(", ")}`);
  }
  if (plan.staleCommunes.length > PREVIEW) {
    console.log(`  … et ${plan.staleCommunes.length - PREVIEW} autre(s).`);
  }
  if (plan.staleCommunes.length > 0) {
    console.log(
      "  Ces communes ont sans doute change de wilaya depuis 2019 : Yalidine les renvoie sous leur",
    );
    console.log(
      "  wilaya actuelle, donc elles viennent d'etre ajoutees a cote. Fermer l'ancienne ligne (rien",
    );
    console.log(
      "  n'est supprime, l'historique des commandes garde le nom) evite que la meme commune soit",
    );
    console.log("  proposee deux fois, dont une sous un code de wilaya que Yalidine refuserait.");
  }
  if (plan.staleCommunesSkipped.length > 0) {
    console.log(
      `\n${plan.staleCommunesSkipped.length} commune(s) sans correspondance Yalidine, laissee(s) ACTIVES :`,
    );
    for (const label of plan.staleCommunesSkipped.slice(0, PREVIEW)) console.log(`  ${label}`);
    if (plan.staleCommunesSkipped.length > PREVIEW) {
      console.log(`  … et ${plan.staleCommunesSkipped.length - PREVIEW} autre(s).`);
    }
    console.log(
      "  Rien n'a ete ferme : la liste de communes recue de Yalidine semble incomplete, et la fermer",
    );
    console.log("  en bloc viderait le tunnel de commande. Relancez quand la liste sera complete.");
  }

  /**
   * A wilaya Yalidine sent that we have no row for is REPORTED and never
   * inserted, and that asymmetry with communes is the point. `wilaya.code` is
   * the official administrative division — 01 to 69, fixed by the Journal
   * officiel — so minting one from a carrier's id would write the carrier's idea
   * of the map into the column that means "the state's map". Communes are
   * different: `commune.code` is a local reference (wilaya code + ordinal, never
   * the postal code) that nothing shipping-related joins on, so there a new row
   * is exactly the right answer.
   */
  if (plan.unmatchedWilayas.length > 0) {
    console.log(
      `\n${plan.unmatchedWilayas.length} wilaya(s) de Yalidine sans ligne correspondante chez nous (signalees, jamais inserees) :`,
    );
    for (const label of plan.unmatchedWilayas.slice(0, PREVIEW)) console.log(`  ${label}`);
    if (plan.unmatchedWilayas.length > PREVIEW) {
      console.log(`  … et ${plan.unmatchedWilayas.length - PREVIEW} autre(s).`);
    }
    console.log(
      "  Le code de wilaya est le decoupage officiel : il ne s'invente pas depuis un identifiant transporteur.",
    );
  }
  if (plan.unclaimedWilayas.length > 0) {
    console.log(
      `
${plan.unclaimedWilayas.length} wilaya(s) de chez nous que Yalidine n'a pas renvoyee(s) :`,
    );
    for (const label of plan.unclaimedWilayas.slice(0, PREVIEW)) console.log(`  ${label}`);
    if (plan.unclaimedWilayas.length > PREVIEW) {
      console.log(`  … et ${plan.unclaimedWilayas.length - PREVIEW} autre(s).`);
    }
    console.log(
      "  Celles qui n'ont plus aucune commune a proposer sont fermees (active -> false) et figurent",
    );
    console.log(
      "  dans la liste des wilayas modifiees ci-dessus : une wilaya ouverte sans commune est une",
    );
    console.log(
      "  destination que la cliente choisit sans pouvoir terminer sa commande. Les autres gardent leur",
    );
    console.log("  couverture actuelle. shipping_rate.active n'est jamais touche.");
  }
  if (plan.unmatchedCommunes.length > 0) {
    console.log(
      `\n${plan.unmatchedCommunes.length} commune(s) de Yalidine impossibles a ajouter :`,
    );
    for (const label of plan.unmatchedCommunes.slice(0, PREVIEW)) console.log(`  ${label}`);
    if (plan.unmatchedCommunes.length > PREVIEW) {
      console.log(`  … et ${plan.unmatchedCommunes.length - PREVIEW} autre(s).`);
    }
    console.log("  Une commune ne peut exister que rattachee a une wilaya que nous avons deja.");
  }

  if (plan.conflicts.length > 0) {
    console.log(`\n${plan.conflicts.length} correspondance(s) ambigue(s), laissee(s) de cote :`);
    for (const line of plan.conflicts) console.log(`  ${line}`);
    console.log(
      "  Corrigez le nom en base (ou renseignez le yalidine_id a la main) puis relancez : un rapprochement devine serait pire qu'aucun.",
    );
  }
  console.log("");
}

/**
 * Apply the plan. One transaction: a sync that half-updated the map would leave
 * the checkout offering communes under names Yalidine no longer accepts.
 *
 * `yalidine_id` is written on every MATCHED update, including the ones that only
 * change a name, so the second run has an id to key on for every row the first
 * one touched. The stale rows are the exception: no id, only `active = false`.
 */
async function apply(db: ReturnType<typeof drizzle>, plan: Plan): Promise<void> {
  await db.transaction(async (tx) => {
    // Communes first, so a wilaya is never opened before the commune list it
    // needs — the same order buildPlan reasons in.
    if (plan.communeInserts.length > 0) {
      await tx.insert(commune).values(
        plan.communeInserts.map((row) => ({
          code: row.code,
          wilayaCode: row.wilayaCode,
          nameFr: row.nameFr,
          nameAr: row.nameAr,
          active: row.active,
          yalidineId: row.yalidineId,
        })),
      );
    }
    for (const update of plan.communeUpdates) {
      await tx.update(commune).set(setClause(update)).where(eq(commune.code, update.code));
    }
    // The stale rows, in the same transaction as the inserts that replaced them:
    // a run that added the new commune but failed to close the old one would leave
    // exactly the duplicate this bucket exists to prevent.
    for (const update of plan.staleCommunes) {
      await tx.update(commune).set(setClause(update)).where(eq(commune.code, update.code));
    }
    for (const update of plan.wilayaUpdates) {
      await tx.update(wilaya).set(setClause(update)).where(eq(wilaya.code, update.code));
    }
  });
}

/**
 * Only the columns that actually change, plus `yalidine_id` wherever Yalidine
 * matched the row, so the next run has an id to key on. A stale row carries no
 * id and gets none: writing one would make every later run key on a match that
 * never happened. Note what is absent and stays absent: any mention of
 * `shipping_rate`.
 */
function setClause(update: RowUpdate) {
  return {
    ...(update.yalidineId === undefined ? {} : { yalidineId: update.yalidineId }),
    ...(update.nameFr === undefined ? {} : { nameFr: update.nameFr }),
    ...(update.nameAr === undefined ? {} : { nameAr: update.nameAr }),
    ...(update.active === undefined ? {} : { active: update.active }),
  };
}

main().catch((error: unknown) => {
  console.error(`\n${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
