/**
 * Seed data for local development and the first deployment of an EMPTY shop.
 *
 * Safety rules:
 * - Refuses to run once any order exists, unless SEED_FORCE=1 is set.
 * - Products are upserted on `slug`; images are replaced.
 * - Variants are upserted on (product_id, size, color): existing rows keep
 *   their id and stock_qty, only variants absent from the seed are removed.
 * - Wilayas and communes are upserted on their primary key, and an EXISTING
 *   wilaya never has its `active` flag overwritten (the owner may have
 *   toggled it in the admin).
 * - Shipping rates are inserted only when missing (ON CONFLICT DO NOTHING),
 *   so tariffs entered by the owner are never overwritten.
 * Running it twice on an empty shop yields the same row counts.
 *
 *   npm run db:seed          (requires a running DB + applied migrations)
 *
 * Wilayas and communes come from the committed snapshot
 * src/db/data/dz-geo.json (69 wilayas, loi n° 26-06 du 4 avril 2026). That
 * snapshot is a STARTING POINT only: the Yalidine refresh
 * (`npm run sync:dz`, scripts/sync-dz.ts) fills in the `wilaya` and `commune`
 * tables from the Yalidine API (/wilayas and /communes), which is the source of
 * truth because we can only deliver where Yalidine delivers. It needs
 * YALIDINE_API_ID and YALIDINE_API_TOKEN in .env.local and has not been run
 * against the live API yet.
 *
 * All prices are placeholders in DZD centimes; the owner edits them in the
 * admin (phase 4). Images are local SVG placeholders under
 * public/images/products/ (never external URLs).
 */
import { eq, inArray, sql } from "drizzle-orm";
import path from "node:path";
import dzGeo from "./data/dz-geo.json";
import type { Database } from "./index";
import type { TargetAudience } from "./enums";
import { commune, product, productImage, shippingRate, variant, wilaya } from "./schema";

/** DZD -> centimes (kept local so the seed does not depend on src/lib/money). */
const dzd = (amount: number): number => Math.round(amount * 100);

// ---------------------------------------------------------------------------
// Lots (friperie, sold per kilo)
// ---------------------------------------------------------------------------

interface LotSeed {
  slug: string;
  nameFr: string;
  nameAr: string;
  descriptionFr: string;
  descriptionAr: string;
  weightKg: 3 | 5 | 10;
  targetAudience: TargetAudience;
  priceDzd: number;
  image: string;
}

const LOT_PRICES: Record<LotSeed["weightKg"], number> = {
  3: dzd(4500),
  5: dzd(7000),
  10: dzd(12500),
};

const LOTS: LotSeed[] = [
  {
    slug: "lot-femme-3kg",
    nameFr: "Lot femme 3 kg",
    nameAr: "دفعة نسائية 3 كغ",
    descriptionFr:
      "Environ 12 à 15 pièces femme de seconde main triées à la main\u00A0: hauts, robes, jeans et vestes de saison. Marques européennes, état très bon à excellent.",
    descriptionAr:
      "حوالي 12 إلى 15 قطعة نسائية مستعملة مختارة يدويًا: قمصان، فساتين، جينز وسترات موسمية. ماركات أوروبية في حالة جيدة جدًا إلى ممتازة.",
    weightKg: 3,
    targetAudience: "femme",
    priceDzd: LOT_PRICES[3],
    image: "lot-femme.svg",
  },
  {
    slug: "lot-femme-5kg",
    nameFr: "Lot femme 5 kg",
    nameAr: "دفعة نسائية 5 كغ",
    descriptionFr:
      "Environ 20 à 25 pièces femme\u00A0: un mélange équilibré de hauts, bas et pièces d'extérieur. Idéal pour renouveler sa garde-robe ou pour la revente.",
    descriptionAr:
      "حوالي 20 إلى 25 قطعة نسائية: مزيج متوازن من القطع العلوية والسفلية والملابس الخارجية. مثالية لتجديد خزانة الملابس أو لإعادة البيع.",
    weightKg: 5,
    targetAudience: "femme",
    priceDzd: LOT_PRICES[5],
    image: "lot-femme.svg",
  },
  {
    slug: "lot-homme-5kg",
    nameFr: "Lot homme 5 kg",
    nameAr: "دفعة رجالية 5 كغ",
    descriptionFr:
      "Environ 18 à 22 pièces homme\u00A0: chemises, t-shirts, pantalons, pulls et vestes légères. Sélection propre, lavée et prête à porter.",
    descriptionAr:
      "حوالي 18 إلى 22 قطعة رجالية: قمصان، تيشيرتات، سراويل، كنزات وسترات خفيفة. مجموعة نظيفة ومغسولة وجاهزة للارتداء.",
    weightKg: 5,
    targetAudience: "homme",
    priceDzd: LOT_PRICES[5],
    image: "lot-homme.svg",
  },
  {
    slug: "lot-mixte-10kg",
    nameFr: "Lot mixte 10 kg",
    nameAr: "دفعة مختلطة 10 كغ",
    descriptionFr:
      "Le grand lot\u00A0: environ 40 à 50 pièces femme et homme mélangées, toutes saisons. Le meilleur prix au kilo, parfait pour les revendeurs.",
    descriptionAr:
      "الدفعة الكبيرة: حوالي 40 إلى 50 قطعة نسائية ورجالية مختلطة لجميع الفصول. أفضل سعر للكيلو، مثالية للباعة.",
    weightKg: 10,
    targetAudience: "mixte",
    priceDzd: LOT_PRICES[10],
    image: "lot-mixte.svg",
  },
  {
    slug: "lot-enfant-3kg",
    nameFr: "Lot enfant 3 kg",
    nameAr: "دفعة أطفال 3 كغ",
    descriptionFr:
      "Environ 15 à 20 pièces enfant de 2 à 10 ans\u00A0: t-shirts, pantalons, robes, sweats. Vêtements doux et solides, contrôlés un par un.",
    descriptionAr:
      "حوالي 15 إلى 20 قطعة للأطفال من 2 إلى 10 سنوات: تيشيرتات، سراويل، فساتين وكنزات. ملابس ناعمة ومتينة تم فحصها قطعة قطعة.",
    weightKg: 3,
    targetAudience: "enfant",
    priceDzd: LOT_PRICES[3],
    image: "lot-enfant.svg",
  },
  {
    slug: "lot-mixte-3kg-decouverte",
    nameFr: "Lot découverte mixte 3 kg",
    nameAr: "دفعة اكتشاف مختلطة 3 كغ",
    descriptionFr:
      "Pour essayer la friperie au kilo\u00A0: environ 12 pièces femme et homme, pièces basiques et quelques coups de cœur. Retrait en boutique conseillé.",
    descriptionAr:
      "لتجربة الملابس المستعملة بالكيلو: حوالي 12 قطعة نسائية ورجالية، قطع أساسية وبعض القطع المميزة. يُنصح بالاستلام من المتجر.",
    weightKg: 3,
    targetAudience: "mixte",
    priceDzd: LOT_PRICES[3],
    image: "lot-mixte.svg",
  },
];

// ---------------------------------------------------------------------------
// Pieces (pret-a-porter, sold per piece with size and colour)
// ---------------------------------------------------------------------------

interface PieceSeed {
  slug: string;
  nameFr: string;
  nameAr: string;
  descriptionFr: string;
  descriptionAr: string;
  brand: string;
  category: string;
  priceDzd: number;
  images: string[];
  variants: { size: string; color: string; stockQty: number }[];
}

const PIECES: PieceSeed[] = [
  {
    slug: "robe-midi-fleurie-zara",
    nameFr: "Robe midi fleurie",
    nameAr: "فستان ميدي مزهر",
    descriptionFr: "Robe midi à imprimé fleuri, manches courtes, taille cintrée. Viscose légère, doublure intégrale.",
    descriptionAr: "فستان ميدي بطبعة زهور، أكمام قصيرة وخصر مشدود. فيسكوز خفيف مع بطانة كاملة.",
    brand: "Zara",
    category: "robe",
    priceDzd: dzd(6900),
    images: ["piece-1.svg", "piece-2.svg"],
    variants: [
      { size: "S", color: "bleu", stockQty: 2 },
      { size: "M", color: "bleu", stockQty: 3 },
      { size: "L", color: "bleu", stockQty: 1 },
    ],
  },
  {
    slug: "robe-chemise-lin-mango",
    nameFr: "Robe chemise en lin",
    nameAr: "فستان قميص من الكتان",
    descriptionFr: "Robe chemise longue en lin mélangé, ceinture à nouer, boutons nacrés. Idéale pour l'été.",
    descriptionAr: "فستان قميص طويل من الكتان المخلوط، حزام للربط وأزرار لؤلؤية. مثالي للصيف.",
    brand: "Mango",
    category: "robe",
    priceDzd: dzd(7900),
    images: ["piece-3.svg"],
    variants: [
      { size: "S", color: "beige", stockQty: 2 },
      { size: "M", color: "beige", stockQty: 2 },
      { size: "M", color: "blanc", stockQty: 1 },
      { size: "L", color: "blanc", stockQty: 1 },
    ],
  },
  {
    slug: "jean-slim-taille-haute-levis",
    nameFr: "Jean slim taille haute",
    nameAr: "جينز ضيق بخصر عالٍ",
    descriptionFr: "Jean slim taille haute en denim stretch, cinq poches, coupe qui allonge la silhouette.",
    descriptionAr: "جينز ضيق بخصر عالٍ من الدنيم المطاطي، خمسة جيوب وقصة تطيل القوام.",
    brand: "Levi's",
    category: "pantalon",
    priceDzd: dzd(9500),
    images: ["piece-2.svg"],
    variants: [
      { size: "36", color: "bleu foncé", stockQty: 3 },
      { size: "38", color: "bleu foncé", stockQty: 4 },
      { size: "40", color: "bleu foncé", stockQty: 2 },
      { size: "38", color: "noir", stockQty: 2 },
    ],
  },
  {
    slug: "pantalon-chino-homme-pullbear",
    nameFr: "Pantalon chino homme",
    nameAr: "سروال تشينو رجالي",
    descriptionFr: "Chino coupe droite en coton, taille avec passants, finition légèrement satinée.",
    descriptionAr: "سروال تشينو بقصة مستقيمة من القطن، خصر بعُرى للحزام ولمسة نهائية ناعمة.",
    brand: "Pull&Bear",
    category: "pantalon",
    priceDzd: dzd(5500),
    images: ["piece-3.svg", "piece-1.svg"],
    variants: [
      { size: "40", color: "beige", stockQty: 2 },
      { size: "42", color: "beige", stockQty: 3 },
      { size: "42", color: "kaki", stockQty: 2 },
    ],
  },
  {
    slug: "chemise-oxford-homme-massimo-dutti",
    nameFr: "Chemise Oxford homme",
    nameAr: "قميص أوكسفورد رجالي",
    descriptionFr: "Chemise Oxford en coton peigné, col boutonné, coupe regular. Un classique du vestiaire.",
    descriptionAr: "قميص أوكسفورد من القطن الممشط، ياقة بأزرار وقصة عادية. قطعة كلاسيكية أساسية.",
    brand: "Massimo Dutti",
    category: "chemise",
    priceDzd: dzd(7200),
    images: ["piece-1.svg"],
    variants: [
      { size: "M", color: "blanc", stockQty: 3 },
      { size: "L", color: "blanc", stockQty: 3 },
      { size: "L", color: "bleu ciel", stockQty: 2 },
      { size: "XL", color: "bleu ciel", stockQty: 1 },
    ],
  },
  {
    slug: "chemisier-satin-femme-stradivarius",
    nameFr: "Chemisier satiné",
    nameAr: "بلوزة ساتان",
    descriptionFr: "Chemisier fluide en satin, col chemise, manches longues à poignets boutonnés.",
    descriptionAr: "بلوزة انسيابية من الساتان، ياقة قميص وأكمام طويلة بأساور مزررة.",
    brand: "Stradivarius",
    category: "chemise",
    priceDzd: dzd(4800),
    images: ["piece-2.svg"],
    variants: [
      { size: "S", color: "vert émeraude", stockQty: 2 },
      { size: "M", color: "vert émeraude", stockQty: 2 },
      { size: "M", color: "noir", stockQty: 3 },
    ],
  },
  {
    slug: "veste-blazer-femme-hm",
    nameFr: "Blazer oversize",
    nameAr: "بليزر واسع",
    descriptionFr: "Blazer oversize à revers crantés, fermeture un bouton, épaules légèrement structurées.",
    descriptionAr: "بليزر واسع بطيات مسننة، إغلاق بزر واحد وأكتاف مهيكلة قليلًا.",
    brand: "H&M",
    category: "veste",
    priceDzd: dzd(8900),
    images: ["piece-3.svg", "piece-2.svg"],
    variants: [
      { size: "S", color: "noir", stockQty: 1 },
      { size: "M", color: "noir", stockQty: 2 },
      { size: "M", color: "beige", stockQty: 1 },
    ],
  },
  {
    slug: "veste-jean-homme-jack-jones",
    nameFr: "Veste en jean homme",
    nameAr: "سترة جينز رجالية",
    descriptionFr: "Veste en jean délavé, poches poitrine à rabat, coupe droite intemporelle.",
    descriptionAr: "سترة جينز باهتة، جيوب صدر بغطاء وقصة مستقيمة خالدة.",
    brand: "Jack & Jones",
    category: "veste",
    priceDzd: dzd(9800),
    images: ["piece-1.svg"],
    variants: [
      { size: "M", color: "bleu clair", stockQty: 2 },
      { size: "L", color: "bleu clair", stockQty: 2 },
    ],
  },
  {
    slug: "jupe-plissee-midi-bershka",
    nameFr: "Jupe plissée midi",
    nameAr: "تنورة ميدي مطوية",
    descriptionFr: "Jupe midi plissée à taille élastique, tombé fluide, se porte avec un pull ou un chemisier.",
    descriptionAr: "تنورة ميدي مطوية بخصر مطاطي وانسدال انسيابي، تُرتدى مع كنزة أو بلوزة.",
    brand: "Bershka",
    category: "jupe",
    priceDzd: dzd(4200),
    images: ["piece-2.svg"],
    variants: [
      { size: "S", color: "camel", stockQty: 3 },
      { size: "M", color: "camel", stockQty: 3 },
      { size: "L", color: "camel", stockQty: 2 },
      { size: "M", color: "noir", stockQty: 2 },
    ],
  },
  {
    slug: "pull-col-roule-laine-only",
    nameFr: "Pull col roulé en laine mélangée",
    nameAr: "كنزة بياقة عالية من الصوف المخلوط",
    descriptionFr: "Pull col roulé en maille douce, laine et acrylique, coupe légèrement ample.",
    descriptionAr: "كنزة بياقة عالية من تريكو ناعم، صوف وأكريليك، بقصة فضفاضة قليلًا.",
    brand: "Only",
    category: "pull",
    priceDzd: dzd(5200),
    images: ["piece-3.svg"],
    variants: [
      { size: "S", color: "écru", stockQty: 2 },
      { size: "M", color: "écru", stockQty: 4 },
      { size: "M", color: "bordeaux", stockQty: 2 },
      { size: "L", color: "bordeaux", stockQty: 1 },
    ],
  },
  {
    slug: "baskets-blanches-cuir-ca",
    nameFr: "Baskets blanches en cuir",
    nameAr: "حذاء رياضي أبيض من الجلد",
    descriptionFr: "Baskets basses en cuir lisse, semelle en caoutchouc, doublure textile respirante.",
    descriptionAr: "حذاء رياضي منخفض من الجلد الناعم، نعل مطاطي وبطانة نسيجية قابلة للتنفس.",
    brand: "C&A",
    category: "chaussures",
    priceDzd: dzd(8500),
    images: ["piece-1.svg", "piece-3.svg"],
    variants: [
      { size: "37", color: "blanc", stockQty: 2 },
      { size: "38", color: "blanc", stockQty: 3 },
      { size: "39", color: "blanc", stockQty: 2 },
      { size: "40", color: "blanc", stockQty: 1 },
    ],
  },
  {
    slug: "sac-bandouliere-vero-moda",
    nameFr: "Sac bandoulière",
    nameAr: "حقيبة كتف",
    descriptionFr: "Petit sac bandoulière en similicuir, bandoulière réglable, fermeture aimantée.",
    descriptionAr: "حقيبة كتف صغيرة من الجلد الصناعي، حزام قابل للتعديل وإغلاق مغناطيسي.",
    brand: "Vero Moda",
    category: "accessoires",
    priceDzd: dzd(3900),
    images: ["piece-2.svg"],
    variants: [
      { size: "unique", color: "noir", stockQty: 4 },
      { size: "unique", color: "cognac", stockQty: 2 },
    ],
  },
];

// ---------------------------------------------------------------------------
// Shipping rates: PLACEHOLDER tiers by wilaya group (home / stop-desk, DZD).
// Codes are the OFFICIAL codes of the 69-wilaya division:
// 49 Timimoun, 50 Bordj Badji Mokhtar, 51 Ouled Djellal, 52 Béni Abbès,
// 53 In Salah, 54 In Guezzam, 55 Touggourt, 56 Djanet, 57 El M'Ghair,
// 58 El Meniaa (loi 19-12), then 59 Aflou, 60 Barika, 61 El Kantara,
// 62 Bir El Ater, 63 El Aricha, 64 Ksar Chellala, 65 Aïn Oussera,
// 66 Messaad, 67 Ksar El Boukhari, 68 Bou Saâda, 69 El Abiodh Sidi Cheikh
// (loi 26-06 / décret 26-206). The owner adjusts real Yalidine tariffs in
// the admin later.
// ---------------------------------------------------------------------------

interface RateTier {
  home: number;
  stopdesk: number;
  codes: readonly string[];
}

const RATE_TIERS: readonly RateTier[] = [
  // Alger
  { home: 400, stopdesk: 300, codes: ["16"] },
  // Neighbouring north-centre wilayas
  { home: 500, stopdesk: 350, codes: ["09", "35", "42", "15", "10", "26", "44", "02", "06"] },
  // Other northern (east / west coast and Tell), incl. 67 Ksar El Boukhari
  {
    home: 600,
    stopdesk: 400,
    codes: ["04", "13", "14", "18", "19", "21", "22", "23", "24", "25", "27", "29", "31", "34", "36", "38", "41", "43", "46", "48", "67"],
  },
  // Hauts plateaux / steppe (incl. the 2026 wilayas 59-66, 68, 69)
  {
    home: 750,
    stopdesk: 500,
    codes: ["03", "05", "07", "12", "17", "20", "28", "32", "40", "45", "51", "59", "60", "61", "62", "63", "64", "65", "66", "68", "69"],
  },
  // South (Béchar, Ouargla, El Oued, Ghardaïa, Béni Abbès, Touggourt, El M'Ghair, El Meniaa)
  { home: 1000, stopdesk: 700, codes: ["08", "30", "39", "47", "52", "55", "57", "58"] },
  // Far south (Adrar, Tamanrasset, Illizi, Tindouf, Timimoun, Bordj Badji Mokhtar, In Salah, In Guezzam, Djanet)
  { home: 1300, stopdesk: 900, codes: ["01", "11", "33", "37", "49", "50", "53", "54", "56"] },
];

const DEFAULT_TIER = { home: 750, stopdesk: 500 };

/**
 * The only wilaya whose delivery is switched ON by a fresh seed: Alger (16),
 * where the shop is. Every other tariff is a placeholder and stays inactive
 * until a real one replaces it.
 */
const LAUNCH_DELIVERY_WILAYA = "16";

function rateForWilaya(code: string): { home: number; stopdesk: number } {
  const tier = RATE_TIERS.find((t) => t.codes.includes(code));
  return tier ? { home: tier.home, stopdesk: tier.stopdesk } : DEFAULT_TIER;
}

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------

export interface SeedResult {
  wilayas: number;
  communes: number;
  lots: number;
  pieces: number;
  variants: number;
  images: number;
  shippingRates: number;
}

const IMAGE_BASE = "/images/products/";

export async function seed(db: Database): Promise<SeedResult> {
  // Never touch a shop that already has orders (variants are linked from
  // order_item, and shipping tariffs may have been edited by the owner).
  const [{ count: orderCount }] = await db.execute<{ count: number }>(
    sql`SELECT count(*)::int AS count FROM "order"`,
  );
  if (orderCount > 0 && process.env.SEED_FORCE !== "1") {
    throw new Error(
      `Refusing to seed: ${orderCount} order(s) already exist. Set SEED_FORCE=1 to override.`,
    );
  }

  // A wilaya is offered at checkout only when the customer can pick a commune
  // in it, so a wilaya with zero communes in the snapshot is seeded inactive.
  // The snapshot's communes still follow the pre-2019 (48 wilayas) division,
  // hence wilayas 49-69 start out inactive; the Yalidine refresh
  // (`npm run sync:dz`) is what fills in the real communes and reactivates them.
  const communesPerWilaya = new Map<string, number>();
  for (const c of dzGeo.communes) {
    communesPerWilaya.set(c.wilayaCode, (communesPerWilaya.get(c.wilayaCode) ?? 0) + 1);
  }
  const inactiveWilayas = dzGeo.wilayas.filter((w) => !communesPerWilaya.has(w.code));
  if (inactiveWilayas.length > 0) {
    console.log(
      `Seed: ${inactiveWilayas.length} wilaya(s) have no commune in src/db/data/dz-geo.json ` +
        `(${inactiveWilayas.map((w) => w.code).join(", ")}) and are inserted inactive; ` +
        "run `npm run sync:dz -- --dry-run` (then without --dry-run) to fill in the " +
        "real communes — it needs YALIDINE_API_ID and YALIDINE_API_TOKEN in .env.local " +
        "and reads geography only.",
    );
  }
  console.log(
    `Seed: delivery is switched ON for wilaya ${LAUNCH_DELIVERY_WILAYA} only. ` +
      `The other ${dzGeo.wilayas.length - 1} shipping_rate rows are inserted with active = false ` +
      "because their tariffs are placeholders; opening one is a manual " +
      "`update shipping_rate set active = true where wilaya_code = '...'` once its real tariff " +
      "is known (no admin screen exposes that flag). " +
      "Existing rows are never touched, so this only affects a fresh database.",
  );

  return db.transaction(async (tx) => {
    let variantsCount = 0;
    let imagesCount = 0;

    // --- wilayas (before communes, orders and shipping rates: FK order) ----
    // Names are refreshed on every seed, `active` NEVER is: once the row
    // exists, only the owner (admin, phase 4) or the future Yalidine refresh
    // decides that flag.
    await tx
      .insert(wilaya)
      .values(
        dzGeo.wilayas.map((w) => ({
          code: w.code,
          nameFr: w.nameFr,
          nameAr: w.nameAr,
          active: communesPerWilaya.has(w.code),
        })),
      )
      .onConflictDoUpdate({
        target: wilaya.code,
        set: { nameFr: sql`excluded.name_fr`, nameAr: sql`excluded.name_ar` },
      });

    // --- communes ---------------------------------------------------------
    await tx
      .insert(commune)
      .values(
        dzGeo.communes.map((c) => ({
          code: c.code,
          wilayaCode: c.wilayaCode,
          nameFr: c.nameFr,
          nameAr: c.nameAr,
          active: true,
        })),
      )
      .onConflictDoUpdate({
        target: commune.code,
        set: {
          wilayaCode: sql`excluded.wilaya_code`,
          nameFr: sql`excluded.name_fr`,
          nameAr: sql`excluded.name_ar`,
        },
      });

    // --- lots -------------------------------------------------------------
    for (const lot of LOTS) {
      const [row] = await tx
        .insert(product)
        .values({
          slug: lot.slug,
          kind: "lot",
          nameFr: lot.nameFr,
          nameAr: lot.nameAr,
          descriptionFr: lot.descriptionFr,
          descriptionAr: lot.descriptionAr,
          priceDzd: lot.priceDzd,
          active: true,
          weightKg: lot.weightKg,
          targetAudience: lot.targetAudience,
          brand: null,
          category: null,
        })
        .onConflictDoUpdate({
          target: product.slug,
          set: {
            kind: sql`excluded.kind`,
            nameFr: sql`excluded.name_fr`,
            nameAr: sql`excluded.name_ar`,
            descriptionFr: sql`excluded.description_fr`,
            descriptionAr: sql`excluded.description_ar`,
            priceDzd: sql`excluded.price_dzd`,
            weightKg: sql`excluded.weight_kg`,
            targetAudience: sql`excluded.target_audience`,
            brand: sql`excluded.brand`,
            category: sql`excluded.category`,
          },
        })
        .returning({ id: product.id });

      await tx.delete(productImage).where(eq(productImage.productId, row.id));
      await tx.insert(productImage).values({
        productId: row.id,
        url: IMAGE_BASE + lot.image,
        altFr: lot.nameFr,
        altAr: lot.nameAr,
        position: 0,
      });
      imagesCount += 1;
    }

    // --- pieces -----------------------------------------------------------
    for (const piece of PIECES) {
      const [row] = await tx
        .insert(product)
        .values({
          slug: piece.slug,
          kind: "piece",
          nameFr: piece.nameFr,
          nameAr: piece.nameAr,
          descriptionFr: piece.descriptionFr,
          descriptionAr: piece.descriptionAr,
          priceDzd: piece.priceDzd,
          active: true,
          weightKg: null,
          targetAudience: null,
          brand: piece.brand,
          category: piece.category,
        })
        .onConflictDoUpdate({
          target: product.slug,
          set: {
            kind: sql`excluded.kind`,
            nameFr: sql`excluded.name_fr`,
            nameAr: sql`excluded.name_ar`,
            descriptionFr: sql`excluded.description_fr`,
            descriptionAr: sql`excluded.description_ar`,
            priceDzd: sql`excluded.price_dzd`,
            weightKg: sql`excluded.weight_kg`,
            targetAudience: sql`excluded.target_audience`,
            brand: sql`excluded.brand`,
            category: sql`excluded.category`,
          },
        })
        .returning({ id: product.id });

      await tx.delete(productImage).where(eq(productImage.productId, row.id));

      // Upsert variants: existing (size, color) rows keep their id and stock.
      await tx
        .insert(variant)
        .values(
          piece.variants.map((v) => ({
            productId: row.id,
            size: v.size,
            color: v.color,
            stockQty: v.stockQty,
          })),
        )
        .onConflictDoNothing({ target: [variant.productId, variant.size, variant.color] });

      // Remove only the variants that are no longer part of the seed.
      const wanted = new Set(piece.variants.map((v) => `${v.size}|${v.color}`));
      const existing = await tx
        .select({ id: variant.id, size: variant.size, color: variant.color })
        .from(variant)
        .where(eq(variant.productId, row.id));
      const stale = existing.filter((v) => !wanted.has(`${v.size}|${v.color}`)).map((v) => v.id);
      if (stale.length > 0) {
        await tx.delete(variant).where(inArray(variant.id, stale));
      }
      variantsCount += piece.variants.length;

      await tx.insert(productImage).values(
        piece.images.map((file, position) => ({
          productId: row.id,
          url: IMAGE_BASE + file,
          altFr: piece.nameFr,
          altAr: piece.nameAr,
          position,
        })),
      );
      imagesCount += piece.images.length;
    }

    // --- shipping rates (one row per wilaya, official codes) ---------------
    // Insert only missing rows: tariffs edited by the owner are kept as-is.
    //
    // `active` is COMMERCIAL availability: "we sell delivery here, at a price
    // we stand behind". Every tariff below is a PLACEHOLDER, so only Alger is
    // switched on at launch — an order to Tamanrasset at an invented price
    // would cost the owner the difference out of her own pocket. The rest
    // follows once real carrier tariffs are known (see `sync:dz`), one row at
    // a time from the admin.
    //
    // Do not confuse this flag with `wilaya.active`, which means something
    // else entirely: "we hold a commune list for this wilaya, so the customer
    // can pick one". The checkout requires BOTH, and each flag keeps its own
    // meaning.
    const rates = dzGeo.wilayas.map((w) => {
      const tier = rateForWilaya(w.code);
      return {
        wilayaCode: w.code,
        priceDzd: dzd(tier.home),
        stopdeskPriceDzd: dzd(tier.stopdesk),
        active: w.code === LAUNCH_DELIVERY_WILAYA,
      };
    });
    await tx.insert(shippingRate).values(rates).onConflictDoNothing({ target: shippingRate.wilayaCode });

    return {
      wilayas: dzGeo.wilayas.length,
      communes: dzGeo.communes.length,
      lots: LOTS.length,
      pieces: PIECES.length,
      variants: variantsCount,
      images: imagesCount,
      shippingRates: rates.length,
    };
  });
}

// ---------------------------------------------------------------------------
// CLI entry: tsx src/db/seed.ts
// ---------------------------------------------------------------------------

async function main() {
  const { config } = await import("dotenv");
  config({ path: [".env.local", ".env"], quiet: true });
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and start `npm run db:local`.");
  }

  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { default: postgres } = await import("postgres");
  const schema = await import("./schema");

  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  const db = drizzle(client, { schema }) as unknown as Database;
  try {
    const result = await seed(db);
    const [counts] = await db.execute<{
      wilayas: string;
      activeWilayas: string;
      communes: string;
      products: string;
      variants: string;
      images: string;
      rates: string;
    }>(sql`
      SELECT (SELECT count(*) FROM wilaya) AS wilayas,
             (SELECT count(*) FROM wilaya WHERE active) AS "activeWilayas",
             (SELECT count(*) FROM commune) AS communes,
             (SELECT count(*) FROM product) AS products,
             (SELECT count(*) FROM variant) AS variants,
             (SELECT count(*) FROM product_image) AS images,
             (SELECT count(*) FROM shipping_rate) AS rates
    `);
    console.log("Seed done:", result);
    console.log("Table totals:", counts);
  } finally {
    await client.end();
  }
}

if (path.basename(process.argv[1] ?? "") === "seed.ts") {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
