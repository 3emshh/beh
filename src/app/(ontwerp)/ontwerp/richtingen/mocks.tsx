import type { ReactNode } from "react";
import type { Direction } from "./directions";
import { prixDa } from "./prix";

/*
  Sketches of the first screen at 360 CSS px. Real product names and prices
  from src/db/seed.ts, real strings from messages/fr.json and messages/ar.json.
  No new Arabic text. The grey photo blocks stand in for photos: the shop has
  no real product photos yet.
*/

type Lang = "fr" | "ar";

const LOTS = [
  { fr: "Lot femme 3 kg", ar: "دفعة نسائية 3 كغ", kg: 3, price: 4500, who: { fr: "Femme", ar: "نساء" } },
  { fr: "Lot homme 5 kg", ar: "دفعة رجالية 5 كغ", kg: 5, price: 7000, who: { fr: "Homme", ar: "رجال" } },
  { fr: "Lot mixte 10 kg", ar: "دفعة مختلطة 10 كغ", kg: 10, price: 12500, who: { fr: "Mixte", ar: "مختلط" } },
  { fr: "Lot enfant 3 kg", ar: "دفعة أطفال 3 كغ", kg: 3, price: 4500, who: { fr: "Enfant", ar: "أطفال" } },
];

const PIECES = [
  { fr: "Robe midi fleurie", ar: "فستان ميدي مزهر", price: 6900 },
  { fr: "Robe chemise en lin", ar: "فستان قميص من الكتان", price: 7900 },
  { fr: "Jean slim taille haute", ar: "جينز ضيق بخصر عالٍ", price: 9500 },
  { fr: "Chemisier satiné", ar: "بلوزة ساتان", price: 4800 },
];

const NAV = {
  home: { fr: "Accueil", ar: "الرئيسية" },
  friperie: { fr: "Friperie", ar: "فريبري" },
  pap: { fr: "Prêt-à-porter", ar: "ملابس جاهزة" },
  boutique: { fr: "La boutique", ar: "المحل" },
  cart: { fr: "Panier", ar: "السلة" },
};

/* ---------- icons (24 px grid, filled when the tab is chosen) ---------- */

const ICON_PATHS: Record<string, string> = {
  home: "M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z",
  friperie: "M8.5 4 4 7l2 3.5 2-1V20h8V9.5l2 1L20 7l-4.5-3c-.6 1.5-1.9 2.4-3.5 2.4S9.1 5.5 8.5 4z",
  pap: "M6 8.5h12L17 20H7z M9.2 8.5a2.8 2.8 0 0 1 5.6 0",
  boutique: "M4 9.5 5.6 4h12.8L20 9.5V20H4z M9.5 20v-5.5h5V20",
  cart: "M4 9h16l-2 11H6z M8.5 9 12 4.5 15.5 9",
  orders: "M7 4h10v16H7z M10 9h4 M10 13h4",
  leads: "M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M5 20c.6-3.4 3.4-5.5 7-5.5s6.4 2.1 7 5.5z",
  products: "M8.5 4 4 7l2 3.5 2-1V20h8V9.5l2 1L20 7l-4.5-3c-.6 1.5-1.9 2.4-3.5 2.4S9.1 5.5 8.5 4z",
  numbers: "M5 20V12h3v8z M10.5 20V6h3v14z M16 20v-10h3v10z",
  phone: "M7 3.5h3l1.5 4-2 1.3a10 10 0 0 0 5.7 5.7l1.3-2 4 1.5v3c0 1-.8 1.7-1.8 1.6C11.5 18 6 12.5 5.4 5.3 5.3 4.3 6 3.5 7 3.5z",
  clock: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M12 8v4.5l3 2",
  check: "M5 12.5 10 17l9-10",
  truck: "M3 7h11v9H3z M14 10h4l3 3v3h-7z M7 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M17 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  filter: "M4 6h16 M7 12h10 M10 18h4",
  chevron: "M9 6l6 6-6 6",
};

function Icon({ name, filled = false, size = 24 }: { name: string; filled?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 1.25 : 1.75}
      strokeLinejoin="round"
      strokeLinecap="round"
      className="m-icon"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

/* ---------- shared pieces ---------- */

function Price({ dinars, className }: { dinars: number; className?: string }) {
  return (
    <bdi dir="ltr" className={`m-price ${className ?? ""}`}>
      {prixDa(dinars)}
    </bdi>
  );
}

function Phone({ label, lang, children }: { label: string; lang: Lang | "fr-admin"; children: ReactNode }) {
  const l = lang === "fr-admin" ? "fr" : lang;
  return (
    <figure className="phone">
      <figcaption>{label}</figcaption>
      <div className="phone-screen" lang={l} dir={l === "ar" ? "rtl" : "ltr"}>
        {children}
      </div>
    </figure>
  );
}

function Header({ lang }: { lang: Lang }) {
  return (
    <header className="m-header">
      <bdi dir="ltr" className="m-brand">
        BEH
      </bdi>
      <span className="m-lang" lang={lang === "fr" ? "ar" : "fr"}>
        {lang === "fr" ? "العربية" : "Français"}
      </span>
    </header>
  );
}

type Tab = { key: keyof typeof ICON_PATHS; label: string; count?: number };

function TabBar({ tabs, current }: { tabs: Tab[]; current: string }) {
  return (
    <nav className="m-tabbar" aria-label="Tabbalk (schets)">
      {tabs.map((t) => {
        const on = t.key === current;
        return (
          <span key={t.key} className="m-tab" aria-current={on ? "page" : undefined}>
            <span className="m-tab-icon">
              <Icon name={t.key} filled={on} />
              {t.count ? <span className="m-count">{t.count}</span> : null}
            </span>
            <span className="m-tab-label">{t.label}</span>
          </span>
        );
      })}
    </nav>
  );
}

function storeTabs(lang: Lang, withBoutique: boolean): Tab[] {
  const first: Tab = withBoutique
    ? { key: "friperie", label: NAV.friperie[lang] }
    : { key: "home", label: NAV.home[lang] };
  const rest: Tab[] = withBoutique
    ? [
        { key: "pap", label: NAV.pap[lang] },
        { key: "boutique", label: NAV.boutique[lang] },
      ]
    : [
        { key: "friperie", label: NAV.friperie[lang] },
        { key: "pap", label: NAV.pap[lang] },
      ];
  return [first, ...rest, { key: "cart", label: NAV.cart[lang], count: 1 }];
}

const ADMIN_TABS: Tab[] = [
  { key: "orders", label: "Commandes" },
  { key: "leads", label: "Clientes" },
  { key: "products", label: "Produits" },
  { key: "numbers", label: "Chiffres" },
];

const ORDERS = [
  { no: "BEH-2026-0002", name: "Sofiane Hadj Merabet", total: 12900, mode: "delivery" as const },
  { no: "BEH-2026-0001", name: "Lynda Benkhedda-Ait Ouarab", total: 7000, mode: "pickup" as const },
];

function PhotoBlock({ className }: { className?: string }) {
  return <span className={`m-photo ${className ?? ""}`} aria-hidden="true" />;
}

/* ---------- signatures ---------- */

export function Reglette({ kg, size = "list" }: { kg: number; size?: "list" | "page" | "mini" }) {
  const pct = Math.min(kg, 10) * 10;
  return (
    <span className={`reglette reglette-${size}`} aria-hidden="true">
      <span className="reglette-fill" style={{ inlineSize: `${pct}%` }} />
      {kg > 10 ? <span className="reglette-plus">10+</span> : null}
    </span>
  );
}

export function FloorTile({ size = 24 }: { size?: 24 | 40 }) {
  return (
    <span className={`tile tile-${size}`} aria-hidden="true">
      2
    </span>
  );
}

/* ---------- 1. La pesée ---------- */

function PeseeStore({ lang }: { lang: Lang }) {
  const perLot = lang === "fr" ? "le lot" : "للدفعة";
  return (
    <>
      <Header lang={lang} />
      <div className="m-body">
        <h4 className="m-title">{NAV.friperie[lang]}</h4>
        <p className="m-intro">
          {lang === "fr"
            ? "Vêtements de seconde main vendus au kilo, en lots de 3, 5 ou 10 kg."
            : "ملابس مستعملة تُباع بالكيلو، في دفعات من 3 أو 5 أو 10 كيلوغرامات."}
        </p>
        <ul className="m-group">
          {[...LOTS].sort((a, b) => a.kg - b.kg).map((lot) => (
            <li key={lot.fr} className="pesee-row">
              <PhotoBlock className="pesee-photo" />
              <span className="pesee-main">
                <span className="pesee-kg">
                  <bdi dir="ltr">{lot.kg}</bdi>
                  <span className="pesee-unit">{lang === "fr" ? "kg" : "كغ"}</span>
                </span>
                <Reglette kg={lot.kg} />
                <span className="pesee-foot">
                  <span className="m-muted">{lot.who[lang]}</span>
                  <span>
                    <Price dinars={lot.price} /> <span className="m-muted">{perLot}</span>
                  </span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <TabBar tabs={storeTabs(lang, false)} current="friperie" />
    </>
  );
}

function StatusChip({ kind }: { kind: "attn" | "done" }) {
  return kind === "attn" ? (
    <span className="chip chip-attn">
      <Icon name="phone" size={16} />
      En attente
    </span>
  ) : (
    <span className="chip chip-done">
      <Icon name="check" size={16} />
      Retirée
    </span>
  );
}

function OrderRows({ tile = false }: { tile?: boolean }) {
  return (
    <ul className="m-group">
      {ORDERS.map((o) => (
        <li key={o.no} className="order-row">
          <span className="order-top">
            <span className="order-no">{o.no}</span>
            <Price dinars={o.total} className="order-total" />
          </span>
          <span className="order-name">{o.name}</span>
          <span className="order-foot">
            <span className="order-mode">
              {o.mode === "pickup" ? (
                tile ? <FloorTile /> : <Icon name="boutique" size={18} />
              ) : (
                <Icon name="truck" size={18} />
              )}
              {o.mode === "pickup" ? "Retrait" : "Livraison"}
            </span>
            <StatusChip kind="attn" />
          </span>
        </li>
      ))}
    </ul>
  );
}

function PeseeAdmin() {
  return (
    <>
      <header className="m-header">
        <span className="m-brand">Commandes</span>
      </header>
      <div className="m-body">
        <span className="m-filter-row">
          <span>Statut</span>
          <span className="m-filter-value">
            En attente <bdi dir="ltr">2</bdi>
            <Icon name="chevron" size={18} />
          </span>
        </span>
        <OrderRows />
        <h4 className="m-subtitle">Produits, lots</h4>
        <ul className="m-group">
          {LOTS.slice(0, 2).map((lot) => (
            <li key={lot.fr} className="admin-lot">
              <span className="pesee-kg pesee-kg-small">
                <bdi dir="ltr">{lot.kg}</bdi>
                <span className="pesee-unit">kg</span>
              </span>
              <Reglette kg={lot.kg} size="mini" />
              <Price dinars={lot.price} />
            </li>
          ))}
        </ul>
      </div>
      <TabBar tabs={ADMIN_TABS} current="orders" />
    </>
  );
}

/* ---------- 2. Vitrine ---------- */

function VitrineStore({ lang }: { lang: Lang }) {
  return (
    <>
      <Header lang={lang} />
      <div className="m-body">
        <h4 className="m-title">{NAV.pap[lang]}</h4>
        <span className="vitrine-filter">
          <span className="vitrine-chip">
            <Icon name="filter" size={18} />
            {lang === "fr" ? "Filtrer" : "تصفية"}
          </span>
          <span className="m-muted">
            <bdi dir="ltr">12</bdi> {lang === "fr" ? "pièces" : "قطعة"}
          </span>
        </span>
        <ul className="vitrine-grid">
          {PIECES.map((p) => (
            <li key={p.fr}>
              <span className="vitrine-photo">
                <PhotoBlock className="vitrine-photo-img" />
                <span className="price-card">
                  <Price dinars={p.price} />
                </span>
              </span>
              <span className="vitrine-name">{p[lang]}</span>
            </li>
          ))}
        </ul>
      </div>
      <TabBar tabs={storeTabs(lang, false)} current="pap" />
    </>
  );
}

function VitrineAdmin() {
  return (
    <>
      <header className="m-header">
        <span className="m-brand">Commandes</span>
      </header>
      <div className="m-body">
        <span className="vitrine-status-row">
          <span className="vitrine-chip vitrine-chip-on">
            En attente <bdi dir="ltr">2</bdi>
          </span>
          <span className="vitrine-chip">En cours</span>
          <span className="vitrine-chip">Terminées</span>
        </span>
        <OrderRows />
        <span className="vitrine-actions">
          <span className="btn-tonal">
            <Icon name="phone" size={18} />
            Appeler
          </span>
          <span className="btn-tonal">WhatsApp</span>
        </span>
        <span className="btn-primary">Confirmer</span>
      </div>
      <TabBar tabs={ADMIN_TABS} current="orders" />
    </>
  );
}

/* ---------- 3. Deuxième étage ---------- */

function EtageStore({ lang }: { lang: Lang }) {
  const t =
    lang === "fr"
      ? {
          tagline: "Le vestiaire d'Alger, au kilo ou à la pièce",
          floor: "2e étage",
          mall: "Centre commercial Mohammed Yamoul",
          city: "Bab Ezzouar, Alger",
          heading: "Choisissez votre rayon",
          fri: "Vêtements de seconde main au kilo",
          pap: "Pièces neuves, à l'unité",
        }
      : {
          tagline: "خزانة ملابس الجزائر، بالكيلو أو بالقطعة",
          floor: "الطابق الثاني",
          mall: "المركز التجاري محمد يعمول",
          city: "باب الزوار، الجزائر العاصمة",
          heading: "اختاروا القسم",
          fri: "ملابس مستعملة بالكيلو",
          pap: "قطع جديدة تُباع بالقطعة",
        };
  return (
    <>
      <Header lang={lang} />
      <div className="m-body">
        <h4 className="m-title">{t.tagline}</h4>
        <div className="etage-store">
          <FloorTile size={40} />
          <span>
            <span className="etage-floor">{t.floor}</span>
            <span className="m-muted etage-line">{t.mall}</span>
            <span className="m-muted etage-line">{t.city}</span>
          </span>
        </div>
        <h4 className="m-subtitle">{t.heading}</h4>
        <ul className="m-group">
          <li className="etage-row">
            <PhotoBlock className="etage-photo" />
            <span>
              <span className="etage-row-title">{NAV.friperie[lang]}</span>
              <span className="m-muted">{t.fri}</span>
            </span>
            <Icon name="chevron" size={18} />
          </li>
          <li className="etage-row">
            <PhotoBlock className="etage-photo" />
            <span>
              <span className="etage-row-title">{NAV.pap[lang]}</span>
              <span className="m-muted">{t.pap}</span>
            </span>
            <Icon name="chevron" size={18} />
          </li>
        </ul>
      </div>
      <TabBar tabs={storeTabs(lang, true)} current="friperie-none" />
    </>
  );
}

function EtageAdmin() {
  return (
    <>
      <header className="m-header">
        <span className="m-brand">Commandes</span>
      </header>
      <div className="m-body">
        <h4 className="m-subtitle">En attente</h4>
        <OrderRows tile />
        <span className="vitrine-actions">
          <span className="btn-quiet">
            <Icon name="phone" size={18} />
            Appeler
          </span>
          <span className="btn-quiet">WhatsApp</span>
        </span>
        <span className="btn-primary">Confirmer</span>
      </div>
      <TabBar tabs={ADMIN_TABS} current="orders" />
    </>
  );
}

/* ---------- PC sketch ---------- */

function PcSketch({ d }: { d: Direction }) {
  return (
    <figure className="pc">
      <figcaption>Dashboard op de pc, vanaf 1024 px (schets, verkleind)</figcaption>
      <div className="pc-screen" lang="fr">
        <aside className="pc-side">
          <span className="pc-app">{d.slug === "etage" ? "Administration BEH" : "BEH"}</span>
          {ADMIN_TABS.map((t, i) => (
            <span key={t.key} className="pc-item" aria-current={i === 0 ? "page" : undefined}>
              <Icon name={t.key} filled={i === 0} size={18} />
              {t.label}
            </span>
          ))}
          <span className="pc-bottom">Voir la boutique</span>
        </aside>
        <div className="pc-list">
          {ORDERS.map((o, i) => (
            <span key={o.no} className="pc-row" aria-current={i === 0 ? "true" : undefined}>
              <span className="order-no">{o.no}</span>
              <Price dinars={o.total} />
            </span>
          ))}
        </div>
        <div className="pc-detail">
          <span className="order-no">{ORDERS[0].no}</span>
          <span>{ORDERS[0].name}</span>
          <StatusChip kind="attn" />
          <span className="btn-primary pc-btn">Confirmer</span>
        </div>
      </div>
    </figure>
  );
}

/* ---------- per direction ---------- */

export function Mocks({ d }: { d: Direction }) {
  const Store = d.slug === "pesee" ? PeseeStore : d.slug === "vitrine" ? VitrineStore : EtageStore;
  const Admin = d.slug === "pesee" ? PeseeAdmin : d.slug === "vitrine" ? VitrineAdmin : EtageAdmin;
  const page = d.slug === "pesee" ? "Friperie" : d.slug === "vitrine" ? "Prêt-à-porter" : "Accueil";
  return (
    <>
      <div className="phones">
        <Phone label={`Winkel, ${page}, fr, 360 px`} lang="fr">
          <Store lang="fr" />
        </Phone>
        <Phone label={`Winkel, ${page}, ar, 360 px`} lang="ar">
          <Store lang="ar" />
        </Phone>
        <Phone label="Dashboard, Commandes, 360 px" lang="fr-admin">
          <Admin />
        </Phone>
      </div>
      <PcSketch d={d} />
    </>
  );
}
