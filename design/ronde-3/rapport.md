# Ronde 3: huisstijl in tokens

Stand: 6 december 2026. Ontwerpronde op basis van richting 3, Deuxième étage.

## Na de keuze

- Gekozen: afstemming 2, Sapin. De waarden staan in `DESIGN.md` en `src/app/globals.css`. De tokens houden hun namen (`feuille` voor het groen), dus geen enkele klasse in de code veranderde. In `DESIGN.md` heet de kleur nu Vert sapin.
- PWA-iconen opnieuw gemaakt; `themeColor` in de drie root layouts, `src/app/manifest.ts` en `public/offline.html` staan op `#f3f8f8`.
- `npm run contrast`: groen, 25 paren. Vert sapin haalt 6,94:1 met Chaux (Feuille haalde 6,30:1). `lint:design`: groen, 0 waarschuwingen.
- `/ontwerp/richtingen` en `/ontwerp/huisstijl` zijn verwijderd, elk met een permanente doorverwijzing naar `/` (`next.config.ts`). De route `src/app/(ontwerp)/` met haar root layout blijft.
- `.claude/skills/beh-domain/SKILL.md` beschrijft nu de letters (Noto Kufi Arabic via `next/font/local`) en de tokens uit `DESIGN.md`.
- De rest van dit rapport beschrijft de stand voor de keuze, met afstemming 1 in de tokens.

## Wat er veranderde

- `DESIGN.md` (nieuw, in de root): 16 kleuren, 10 letterniveaus, 7 rondingen, 4 maten en 15 componenten in het formaat van `@google/design.md`, met de uitleg per sectie. Bron voor alles hieronder.
- `src/app/globals.css`: de tokens van ronde 0 (cream, sand, charcoal, accent in terracotta) zijn weg. In de plaats komen de namen van richting 3:
  - grond en vlakken: `chaux`, `chaux-ombree`, `filet` en `ligne`;
  - tekst: `encre` en `pierre`;
  - de actiekleur: `feuille`, `feuille-fonce` en `feuille-pale`;
  - de tegel: `mimosa` en `mimosa-rand`;
  - status klaar: `bleu-fait` en `bleu-pale`;
  - fouten: `rouge` en `rouge-pale`.
- Twee waarden schuiven voor de hele site mee:
  - `text-xs` is nu 13 px in plaats van 12 px (29 plaatsen), want CLAUDE.md zegt nooit kleiner dan 13 px;
  - `rounded-card` is nu 12 px in plaats van 20 px (69 plaatsen).
- 63 bestanden in `src/` kregen de nieuwe klassen, 702 vervangingen. Waar de oude kleur twee betekenissen had, staan ze nu apart:
  - fouten onder een veld, in de foutsamenvatting en bij de login: `rouge` in plaats van terracotta;
  - links, gekozen chips en de gekozen tab: `feuille`;
  - meldingen die moeten opvallen (iPhone-uitleg, meldingen niet ingesteld, de wettelijke grens bij Clientes): een rand in `encre`, geen kleur;
  - "Annuler" in het dashboard: `encre` in plaats van terracotta, want rood is alleen voor een fout in een formulier;
  - "Ajouté au panier", de voorraadgrens en de berichten over meldingen: `encre`, want ze zijn geen fout;
  - randen van velden, keuzes en tweede knoppen: `ligne` (3:1). Haarlijnen en randen van kaders: `filet`.
- Letters: Noto Kufi Arabic voor beide schriften.
  - Eigen subsets, gemaakt met `scripts/fonts/subset.py` uit de TTF van github.com/google/fonts (versie 2.109, sha256 `494f6b61469d7a02a2d63f0fc4930bb007388d8cfe551de5eb98354e100889f3`).
  - De bestanden staan in `src/fonts/` met `OFL.txt` en worden geladen met `next/font/local` (`display: optional`, `adjustFontFallback: false`).
  - Het Latijnse bestand staat op elke pagina, het Arabische alleen in de lettertypestapel van `/ar`.
  - Inter en Noto Sans Arabic van `next/font/google` zijn weg uit de drie root layouts.
- `themeColor` in de drie root layouts, `src/app/manifest.ts` en `public/offline.html` hebben de kleuren van richting 3.
- De PWA-iconen zijn opnieuw gemaakt met `npm run build:icons`: BEH in Chaux op Vert feuille, zonder tegel.
- `src/components/floor-tile.tsx` (nieuw): de verdiepingstegel als één component. Hij staat nog op geen enkel echt scherm, want die schermen komen in ronde 8, 11 en 13.
- `npm run contrast` meet 25 paren van de nieuwe tokens.
- `tests/money.test.ts` haalt elk verwacht bedrag uit `CURRENCY_SYMBOL`. Getest: met `ar: "دج"` in `src/lib/money.ts` blijven `test:money` (23) en `test` (37) groen. Daarna is `DA` teruggezet.

## De drie afstemmingen

Op `/ontwerp/huisstijl` (noindex, toetsen 1 tot 3, 0 voor alle drie). Elke afstemming toont dezelfde drie schermen: Accueil (fr), Friperie (ar) en Commandes (dashboard). De schermen gebruiken dezelfde Tailwind-klassen als de echte componenten. Een afstemming verandert alleen de kleurvariabelen. Tekst komt uit `fr.json` en `ar.json`, namen en prijzen uit de seed.

| | Chaux (OKLCH) | Vert feuille (OKLCH) | Idee |
| --- | --- | --- | --- |
| 1 Feuille | 0.975 0.006 154 | 0.461 0.101 152 | Zoals gekozen in ronde 0. Staat nu in `globals.css`. |
| 2 Sapin | 0.975 0.005 195 | 0.440 0.075 172 | Koeler en stiller. Dennengroen, verder van het groen van de vlag. |
| 3 Tilleul | 0.975 0.008 100 | 0.450 0.085 138 | Warmer. Kalksteen en mosgroen, dichter bij de mimosa. |

Alle drie halen elk paar van de pagina (9 per afstemming, berekend uit de hex). Mimosa, Bleu fait en Rouge zijn in de drie gelijk.

Mijn oordeel:

- Feuille ligt in OKLCH heel dicht bij het groen van de Algerijnse vlag. Ik heb de vlag als #006233 genomen; die waarde heb ik niet in een officiële bron nagekeken. Gemeten: 0.461 0.101 152 tegenover 0.435 0.110 154. Dat is het eerste risico dat ronde 0 noemde.
- Sapin haalt het groen daar het verst vandaan en voelt het rustigst naast de gele tegel.
- Tilleul is het warmst, maar de grond #f8f7f1 schuift naar crème. Het draaiboek waarschuwt voor die kant op, al staat er geen terracotta bij.
- Ik zou voor 2 kiezen. Het is jouw keuze, liefst ook die van de gérante op haar eigen telefoon.
- Wisselen naar 2 of 3 is waarden overnemen in `DESIGN.md` en `globals.css`. Er wordt geen scherm opnieuw getekend.

Screenshots (productiebuild, tweede bezoek, na `document.fonts.ready`):

- `1-afstemmingen-accueil.png`: het winkelblok met de tegel, in de drie afstemmingen.
- `2-afstemmingen-commandes.png`: de bestellingenlijst, met de tegel bij "Retrait", in de drie afstemmingen.
- `3-site-na-de-tokens.png`: de echte site na de wissel: `/fr`, `/ar/friperie` en `/admin` op 360 px, uit `npm run shots`.

## Cijfers

| Poort | Ronde 2 | Ronde 3 |
| --- | --- | --- |
| lint, typecheck, verify:rtl, check:csv | groen | groen |
| test | 37 tests, groen | 37 tests, groen |
| test:money | 23 tests, groen | 23 tests, groen, onafhankelijk van het muntteken |
| test:copy | rood, 98 fouten | rood, 98 fouten |
| contrast | rood, 1 fout | groen, 25 paren |
| lint:design | overgeslagen (geen DESIGN.md) | groen, 0 fouten, 0 waarschuwingen |
| build | groen | groen |
| shots | groen, 86 schermen | groen, 86 schermen |
| measure | rood, 79 fouten | rood, 73 fouten |
| lighthouse | niet gedraaid | rood, 1 fout (CLS 0,0402 op `/fr/commander`) |

`measure`, met dezelfde instellingen als de meetbasis van ronde 1 (gewicht in KB over de lijn):

| Pagina | Totaal | Fonts | FCP ms | LCP ms | CLS | Langste taak ms |
| --- | --- | --- | --- | --- | --- | --- |
| `/fr` | 209 (was 241) | 17 (was 48) | 872 | 872 | 0 | 194 |
| `/ar` | 243 (was 406) | 47 (was 193) | 920 | 920 | 0 (was 0,0317) | 200 |
| `/fr/friperie` | 241 | 17 | 732 | 732 | 0 | 212 |
| `/fr/pret-a-porter` | 247 | 17 | 788 | 788 | 0 | 200 |
| `/fr/p/robe-midi-fleurie-zara` | 241 | 17 | 736 | 736 | 0 | 202 |
| `/ar/p/lot-femme-3kg` | 276 (was 438) | 47 (was 193) | 816 | 816 | 0 (was 0,0054) | 198 |
| `/fr/panier` | 220 | 17 | 700 | 1 584 | 0,0029 | 203 |
| `/fr/commander` | 238 | 17 | 696 | 696 | 0 | 185 |

- CLS is 0 op 7 van 8 pagina's; in ronde 1 was het boven 0 op 7 van 8. Het panier houdt 0,0029: dat komt van het skelet dat op de mand wacht, niet van de letters.
- FCP ligt 70 tot 160 ms hoger dan in ronde 1. Ik denk dat dat de korte wachttijd van `display: optional` is, maar dat is niet bewezen: ik heb geen trace gemaakt.
- De 73 fouten van `measure`: 64 schermen met tikdoelen onder 48 px (ronde 4), 8 pagina's met een taak boven 50 ms (zoals in ronde 1) en de CLS op het panier.
- Lighthouse geeft prestaties 96 tot 100 en toegankelijkheid 100 op de vijf pagina's.
  - De CLS op `/ar` ging van 0,174 naar 0.
  - De CLS op `/fr/commander` (0,0402) is gelijk aan ronde 1 en komt niet van de letters.
  - TBT op `/ar` (220 ms) en op de fiche (210 ms) is hoger dan in ronde 1 (70 en 30 ms). Ik heb maar één run gedaan, dus of dat schommeling is, weet ik niet.
- Letters gecontroleerd in de bestanden die de browser echt krijgt, in `.next/static/media/`:
  - het Latijnse bestand (17 344 bytes) heeft U+202F, het Arabische (29 824 bytes) niet; het hoeft ook niet, want de stapel op `/ar` valt voor dat teken terug op het Latijnse bestand;
  - elk teken van `messages/ar.json` en `src/db/seed.ts` zit in de twee bestanden samen;
  - in `fr.json` ontbreken alleen de Arabische letters van "العربية" (de taalknop). Die tekent `/fr` met een systeemletter, zodat `/fr` het Arabische bestand niet hoeft te laden.

## Wat nog niet klopt of niet bekeken is

- Geen enkele pagina laat de letters vooraf laden. `.next/server/next-font-manifest.json` is leeg, ook toen de letters rechtstreeks in de root layout stonden. De oorzaak heb ik niet gevonden. Met `display: optional` kan een eerste bezoek op een trage lijn dus de systeemletter tonen. Vanaf de tweede pagina staat het bestand in de cache.
- Ik heb geen referenties bestudeerd in deze ronde. Het plan noemde er geen voor ronde 3, de werkwijze vraagt er 4 à 6.
- Impeccable (de detector) heb ik niet gedraaid.
- Wat zichtbaar blijft tot de ronde van dat scherm:
  - het label in hoofdletters "BAB EZZOUAR · ALGER" boven de kop op Accueil, met een middenpunt (ronde 13);
  - de labels in hoofdletters op de twee ingangen (ronde 13);
  - kop en tabbalk van het dashboard met doorschijnende grond en blur (ronde 5 en 6);
  - de labels van de tabbalk van het dashboard: 11,2 px (`text-[0.7rem]`), onder de 13 px (ronde 6);
  - de vulbalk van het uploaden die `width` animeert (ronde 16).
- De voorbeeldfoto's van de seed zijn roze met een bordeaux silhouet (zichtbaar op `/ar/friperie` in screenshot 3). Ze komen niet uit de tokens en botsen met het groen. Echte foto's zijn nodig (ronde 7 en 10).
- `.claude/skills/beh-domain/SKILL.md` zegt nog dat de letters van `next/font/google` komen (Inter en Noto Sans Arabic). Niet aangepast, want de skills blijven ongemoeid zonder opdracht.
- De ontwerppagina van ronde 0, `/ontwerp/richtingen`, staat er nog. De werkwijze zegt: weg met een permanente doorverwijzing na de keuze. Dat is een verwijdering, dus ik vraag het eerst.
- Nieuwe Arabische tekst: geen. De pagina `/ontwerp/huisstijl` toont "3 دفعات", afgeleid uit de bestaande regel `friperie.results` (vorm "few").

## Wat ik van jou nodig heb

1. De keuze van de afstemming (1 Feuille, 2 Sapin of 3 Tilleul), liefst bekeken door de gérante op haar telefoon.
2. Akkoord om `/ontwerp/richtingen` te verwijderen met een permanente doorverwijzing.
3. Akkoord om `.claude/skills/beh-domain/SKILL.md` bij te werken voor de letters en de tokens.
4. Akkoord voor een commit van ronde 3.
