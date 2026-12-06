# Ronde 1: poorten en meetbasis

Stand: 6 december 2026. Techniekronde, zonder versies. Aan de site zelf is niets veranderd: deze ronde bouwt de poorten en legt de cijfers vast waartegen elke volgende ronde zich meet.

## Wat er is bijgekomen

| Commando | Wat het doet | Server nodig |
| --- | --- | --- |
| `npm test` | zelftests van de poorten (`tests/gates.test.ts`, `node:test` via `tsx --test`): elke regel moet afgaan op een fout voorbeeld en zwijgen op een goed | nee |
| `npm run test:copy` | taalpoort over `messages/fr.json` en `ar.json` | nee |
| `npm run contrast` | meet de kleurparen die de code echt gebruikt, uit de tokens in `src/app/globals.css` | nee |
| `npm run verify:rtl` | geen fysieke richting (`ml-`, `left-`, `text-right`, `margin-left` ...) in `src/` | nee |
| `npm run lint:design` | `design.md lint` op `DESIGN.md`; overgeslagen tot ronde 3 | nee |
| `npm run gates` | alle poorten hierboven plus `lint`, `typecheck` en `check:csv`, met een samenvatting; stopt niet bij de eerste rode | nee |
| `npm run shots` | screenshots van elke winkelroute in fr en ar op 360 en 390 px, en van het dashboard op 360, 390 en 1280 px | ja |
| `npm run measure` | gewicht, LCP, CLS en langste taak met CPU 4x en een trage verbinding; tikdoelen onder 48 px en horizontale scroll op alle routes | ja |
| `npm run lighthouse` | Lighthouse 13.7.0 mobiel op vijf pagina's | ja |

- Code: `scripts/gates/`. Uitvoer van `shots`, `measure` en `lighthouse` gaat naar `.artifacts/` (staat in `.gitignore`).
- De drie browserpoorten draaien tegen een productiebuild op poort 3210: eerst `npm run build`, dan `npm run start`. Ze starten of stoppen zelf geen server.
- Het dashboard vraagt een login. De gebruikersnaam komt uit `SHOTS_ADMIN_USERNAME`, het wachtwoord uit het bestand in `SHOTS_ADMIN_PASSWORD_FILE`, zodat het nooit op een opdrachtregel staat. Zonder die twee slaan `shots` en `measure` het dashboard over en zeggen ze dat.
- Nieuwe devDependencies, vastgepind: `@playwright/test` 1.65.2, `@google/design.md` 0.4.0, `lighthouse` 13.7.0 (alle drie Apache-2.0). Playwright gebruikt de Chromium die al in de cache stond (`chromium-1255`); er is geen browser gedownload.
- `lighthouse` draait als gewoon JavaScript met `node`, niet met `tsx`: Lighthouse stuurt een deel van zijn functies als brontekst naar de pagina, en de hulpfunctie die tsx rond benoemde functies zet, bestaat daar niet. Om dezelfde reden geeft `measure` zijn paginacode als tekst mee.
- De foutrapportage van Lighthouse (Sentry) staat alleen aan als je ervoor kiest. Het script kiest er niet voor.

## Stand van de poorten op de huidige site

| Poort | Stand | Wat ze vindt |
| --- | --- | --- |
| `lint`, `typecheck`, `test`, `check:csv` | groen | 14 zelftests, 11 CSV-controles |
| `test:copy` | rood, 98 fouten, 45 waarschuwingen | 82 keer een gewone spatie voor `: ; ? !`, 9 em-dashes (onder meer in `confirmation.totals.pickupFree`, `cart.quantity` en `admin.numbers.noData`), 5 middenpunten (`Bab Ezzouar · Alger`, `brandSubtitle`, de pushmelding), `sélectionnés avec soin`, `Une erreur est survenue.`; 45 zinnen boven 12 woorden als waarschuwing |
| `contrast` | rood, 1 fout | de rand van velden en keuzes, `sand` #e5dccd op `cream` #faf6f0: 1,26:1, eis 3:1. De 16 andere paren halen hun eis |
| `verify:rtl` | groen | 137 bestanden, geen fysieke richting: dat klopt met de audit ("RTL is zorgvuldig") |
| `lint:design` | groen (overgeslagen) | `DESIGN.md` komt in ronde 3 |
| `shots` | groen | 86 schermen, geen fout in een pagina, geen HTTP 5xx |
| `measure` | rood, 79 fouten | elke geladen pagina heeft een taak boven 50 ms (167 tot 188 ms); CLS boven 0 op 7 van 8 pagina's; op alle 64 gecontroleerde schermen tikdoelen onder 48 px |
| `lighthouse` | rood, 5 fouten | prestaties 92 tot 100 en toegankelijkheid 100 op alle vijf pagina's; CLS boven 0 op alle vijf, waarvan 0,174 op `/ar` |

Dat zijn de bekende fouten uit `design/ronde-0/audit.md`: de em-dashes en middenpunten, de dubbele punt die naar een nieuwe regel valt, de zwakke veldrand, de CLS op `/ar`, de lange taken en de kleine tikdoelen. De poorten werken dus.

## Meetbasis: laden

Productiebuild, Chromium 1255 (Playwright 1.65.2), Android-UA, 360 px, lege cache, 1,6 Mbit/s naar beneden, 750 kbit/s naar boven, 150 ms vertraging, CPU 4x vertraagd. Gewicht in KB over de lijn.

| Pagina | Totaal | Fonts | Script | Beelden | FCP ms | LCP ms | CLS | Langste taak ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/fr` | 241 | 48 | 126 | 0 | 756 | 756 | 0 | 178 |
| `/ar` | 406 | 193 | 140 | 0 | 760 | 760 | 0,0317 | 178 |
| `/fr/friperie` | 273 | 48 | 132 | 2 | 640 | 640 | 0,0003 | 175 |
| `/fr/pret-a-porter` | 279 | 48 | 132 | 2 | 692 | 692 | 0,0003 | 182 |
| `/fr/p/robe-midi-fleurie-zara` | 274 | 48 | 135 | 2 | 652 | 652 | 0,0003 | 188 |
| `/ar/p/lot-femme-3kg` | 438 | 193 | 148 | 1 | 664 | 664 | 0,0054 | 178 |
| `/fr/panier` | 252 | 48 | 137 | 0 | 648 | 1 684 | 0,0031 | 178 |
| `/fr/commander` | 270 | 48 | 135 | 0 | 636 | 636 | 0,0003 | 167 |

- `/fr/panier` en `/fr/commander` zijn nieuw ten opzichte van ronde 0. Op het panier valt de LCP een seconde na de FCP: het skelet wacht op de mand uit localStorage (audit, Toestanden).
- De langste taken liggen nu tussen 167 en 188 ms; in ronde 0 mat het script van toen 265 tot 360 ms op dezelfde pagina's. Gewicht, FCP en CLS zijn gelijk gebleven, de site ook. Het verschil zit in de meting (andere Chromium, andere Playwright), niet in de code. Vergelijk daarom vanaf nu alleen met deze tabel, gemeten met `npm run measure`.
- De beelden zijn klein omdat de productfoto's nog plaatshouders zijn.

## Meetbasis: tikdoelen

- 64 schermen: 13 winkelroutes in fr en ar op 360 en 390 px, en 6 dashboardschermen op 360 en 390 px. Geen enkel scherm scrolt horizontaal.
- Elk scherm heeft tikdoelen onder 48 px. De site gebruikt 44 px (`--spacing-tap: 2.75rem` in `globals.css`), CLAUDE.md vraagt 48. De kop (BEH, de drie links, de taalknop, het panier) is 44 px hoog; de footerlinks zijn 17 px hoog in fr en 29 px in ar; in het dashboard zijn `Modifier`, `Retirer de la vente` en de velden 44 tot 46 px.
- Links midden in lopende tekst tellen niet mee (zoals in WCAG 2.5.8), en ook niet het verborgen element van 1 x 1 px (de skiplink voor hij focus krijgt).

## Meetbasis: Lighthouse

Lighthouse 13.7.0, standaard mobiel (gesimuleerde trage 4G, CPU 4x).

| Pagina | Prestaties | Toegankelijkheid | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- |
| `/fr` | 100 | 100 | 1,1 s | 60 ms | 0,0002 |
| `/ar` | 92 | 100 | 1,1 s | 70 ms | 0,174 |
| `/fr/friperie` | 100 | 100 | 0,8 s | 40 ms | 0,0002 |
| `/fr/p/robe-midi-fleurie-zara` | 100 | 100 | 1,0 s | 30 ms | 0,0002 |
| `/fr/commander` | 99 | 100 | 0,8 s | 70 ms | 0,0404 |

- Scores schommelen een paar punten tussen runs (de vorige run gaf 98 tot 100 op dezelfde pagina's). De CLS van 0,174 op `/ar` komt terug in elke run en is groter dan in `measure` (0,0317), omdat Lighthouse de Arabische letters onder een tragere simulatie laadt: dezelfde oorzaak, de wissel van Noto Sans Arabic met `display: swap` (audit, Prestatie).

## Wat de poorten nog niet doen

- Bedragen en datums (`test:money`): komt in ronde 2, samen met de nieuwe formatter.
- Spelling (`test:spelling`, LanguageTool): ronde 16, na Java 21.
- Drietallen, een kop die de inleiding herhaalt, een knop die niet zegt wat er gebeurt: niet automatisch te vinden. Dat blijft werk voor de nalezing per ronde.
- Een kop die onder de vaste menubalk valt (de screenshot `17-commander-erreurs` toont het nog): het draaiboek noemt het een poort, het plan van ronde 1 niet. Voorstel: in ronde 5, samen met de nieuwe kop, met een zelftest.
- `contrast` kent alleen de paren in zijn lijst. Ronde 3 schrijft die lijst opnieuw uit de gekozen richting.

## Bij de STOP

- Er hoort geen screenshot bij deze ronde: ze verandert niets aan de schermen. De 86 schermen van `npm run shots` staan in `.artifacts/shots/`.
- `npm audit` meldt 4 problemen in de productieafhankelijkheden (`next` kritiek, `sharp`, `postcss` en `source-map-js` hoog). Die bestonden al voor deze ronde; de drie nieuwe pakketten zijn devDependencies. Niet aangepakt, want buiten deze ronde.
- De push naar GitHub is niet gelukt: zie het rapport in de chat.
