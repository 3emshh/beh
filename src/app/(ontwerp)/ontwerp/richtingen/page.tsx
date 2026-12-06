import type { Metadata } from "next";
import { contrastRatio, formatRatio } from "./contrast";
import { directions, type Direction } from "./directions";
import { fontVariables } from "./fonts";
import { FloorTile, Mocks, Reglette } from "./mocks";
import { prixDa } from "./prix";
import { Switcher } from "./switcher";
import "./richtingen.css";

export const metadata: Metadata = {
  title: "Ronde 0: drie richtingen",
  robots: { index: false, follow: false, nocache: true },
};

// Static: no data, no session, no request headers.
export const dynamic = "force-static";

function ContrastTable({ d }: { d: Direction }) {
  return (
    <table className="contrast">
      <thead>
        <tr>
          <th scope="col">Paar</th>
          <th scope="col">Gebruik</th>
          <th scope="col">Gemeten</th>
          <th scope="col">Eis</th>
        </tr>
      </thead>
      <tbody>
        {d.pairs.map((p) => {
          const ratio = contrastRatio(p.fg, p.bg);
          const ok = p.need === 0 || ratio >= p.need;
          return (
            <tr key={`${p.fg}-${p.bg}-${p.use}`}>
              <td>
                <span className="pair" style={{ color: p.fg, background: p.bg }}>
                  Aa
                </span>
                <span className="hex">
                  {p.fg} op {p.bg}
                </span>
              </td>
              <td>{p.use}</td>
              <td className="num">{formatRatio(ratio)}</td>
              <td className={ok ? "pass" : "fail"}>
                {p.need === 0
                  ? "geen eis"
                  : `${ok ? "haalt" : "haalt niet"} ${String(p.need).replace(".", ",")}:1`}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Specimen({ d }: { d: Direction }) {
  return (
    <div className="specimens">
      <div className="specimen" lang="fr">
        <p className="spec-meta">
          Latijn: {d.latin.family}. {d.latin.weights}.
        </p>
        <p className="spec-title">Lot femme 3 kg</p>
        <p className="spec-price">
          <bdi dir="ltr">{prixDa(4500)}</bdi> <span className="spec-light">le lot</span>
        </p>
        <p className="spec-body">
          Vêtements de seconde main vendus au kilo, en lots de 3, 5 ou 10 kg. Retrait gratuit en
          boutique, c&apos;est notre option par défaut.
        </p>
        <p className="spec-why">{d.latin.why}</p>
      </div>
      <div className="specimen" lang="ar" dir="rtl">
        <p className="spec-meta" lang="nl" dir="ltr">
          Arabisch: {d.arabic.family}. {d.arabic.weights}.
        </p>
        <p className="spec-title">دفعة نسائية 3 كغ</p>
        <p className="spec-price">
          <bdi dir="ltr">{prixDa(4500)}</bdi> <span className="spec-light">للدفعة</span>
        </p>
        <p className="spec-body">
          ملابس مستعملة تُباع بالكيلو، في دفعات من 3 أو 5 أو 10 كيلوغرامات. الاستلام من المحل مجاني،
          وهو خيارنا الافتراضي.
        </p>
        <p className="spec-why" lang="nl" dir="ltr">
          {d.arabic.why}
        </p>
      </div>
    </div>
  );
}

function SignatureSample({ d }: { d: Direction }) {
  if (d.slug === "pesee") {
    return (
      <div className="sig-sample" aria-hidden="true">
        {[3, 5, 10, 25].map((kg) => (
          <span key={kg} className="sig-item">
            <span className="sig-label">{kg} kg</span>
            <Reglette kg={kg} size="page" />
          </span>
        ))}
      </div>
    );
  }
  if (d.slug === "vitrine") {
    return (
      <div className="sig-sample" aria-hidden="true">
        <span className="vitrine-photo sig-photo">
          <span className="m-photo vitrine-photo-img" />
          <span className="price-card">
            <bdi dir="ltr" className="m-price">
              {prixDa(12500)}
            </bdi>
          </span>
        </span>
      </div>
    );
  }
  return (
    <div className="sig-sample" aria-hidden="true">
      <FloorTile size={40} />
      <FloorTile size={24} />
    </div>
  );
}

export default function RichtingenPage() {
  return (
    <div className={`page ${fontVariables}`}>
      <header className="page-head">
        <h1>Ronde 0: drie richtingen voor BEH</h1>
        <p>
          Drie echt verschillende richtingen voor de winkel en het dashboard, elk met een eigen
          palet, twee letterrollen, een layoutidee en één signatuur. Kies met de toetsen 1 tot 3 een
          richting op volle breedte, 0 toont ze naast elkaar. Elk contrastcijfer op deze pagina wordt
          berekend uit de hexwaarde ernaast. De schetsen tonen het eerste scherm op 360 px met echte
          namen en prijzen uit de seed en bestaande teksten uit fr.json en ar.json. Grijze blokken
          staan voor foto&apos;s die er nog niet zijn.
        </p>
        <Switcher options={directions.map((d) => ({ id: d.id, label: d.name }))} />
      </header>

      <main id="richtingen" data-focus="0">
        {directions.map((d) => (
          <section
            key={d.id}
            id={`r${d.id}`}
            className={`richting d-${d.slug}`}
            aria-labelledby={`t${d.id}`}
          >
            <h2 id={`t${d.id}`}>
              <kbd>{d.id}</kbd> {d.name}
            </h2>
            <p className="one-line">{d.oneLine}</p>
            <p>{d.idea}</p>

            <h3>Kleuren</h3>
            <ul className="swatches">
              {d.palette.map((s) => (
                <li key={s.name}>
                  <span className="swatch" style={{ background: s.hex }} aria-hidden="true" />
                  <span>
                    <strong>{s.name}</strong> <code>{s.hex}</code>
                    <span className="role">{s.role}</span>
                  </span>
                </li>
              ))}
            </ul>

            <h3>Contrast, berekend (WCAG)</h3>
            <ContrastTable d={d} />

            <h3>Letters</h3>
            <div className="d-font">
              <Specimen d={d} />
            </div>
            <p className="note">Rondingen: {d.radii}</p>

            <h3>Eerste scherm</h3>
            <p>{d.layout}</p>
            <p>{d.dashboard}</p>
            <div className="d-font">
              <Mocks d={d} />
            </div>

            <h3>Signatuur</h3>
            <SignatureSample d={d} />
            <p>{d.signature}</p>

            <h3>Hoe een klant in Bab Ezzouar het leest</h3>
            <p>{d.audience}</p>

            <h3>Wat het vermijdt</h3>
            <ul className="bullets">
              {d.avoids.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>

            <h3>Risico&apos;s en open punten</h3>
            <ul className="bullets">
              {d.risks.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  );
}
