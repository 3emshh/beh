# Ronde 5: navigatie van de winkel

Stand: 6 december 2026. Onglets gekozen en doorgevoerd in de winkel. Niets online.

Bekijken (voor de keuze): `npm run build`, `npm run start`, dan `http://localhost:3210/ontwerp/navigatie`. Die pagina is nu weg, zie Na de keuze. Toetsen 1, 2 en 3 wisselen van versie, `?lang=ar` toont de Arabische versie (`?v=2&lang=ar` werkt ook op een gsm). De pagina heeft `noindex` en laadt geen winkeldata, geen sessie en geen persoonsgegevens: de teksten komen uit `messages/fr.json` en `messages/ar.json`, de namen en prijzen van de lots zijn overgenomen uit `src/db/seed.ts`, de 2 in de mand is een vast voorbeeld.

Doel uit het plan: binnen tien seconden ziet een klant de twee gammes, haar mand en de taalwissel, zonder dat de kop drie regels hoog wordt op 360 px.

## Na de keuze

- Gekozen: Onglets. De antwoorden van Amine: de tabbalk verdwijnt op `commander`; op de fiche blijft hij tot ronde 9, waar hij samen met de vaste balk met prijs en knop beslist wordt. Geen vijfde tab: op Accueil is geen tab gekozen en BEH in de kop leidt naar Accueil. `verify:header` telt mee zoals `measure`. Bij 200 % tekst neemt elk tablabel hooguit twee regels en wordt niets afgesneden, met kortere tablabels; de paginatitels blijven.
- Code in `src/components/nav/`: `tab-bar.tsx` (de tabbalk op de gsm en de vier links in de kop vanaf 768 px, uit dezelfde lijst), `icons.tsx` (kleerhanger, shirt, tas, winkel; lijn en gevuld), `nav-section.tsx` (een fiche zegt zelf of ze bij Friperie of Neuf hoort, want de URL `/p/<slug>` zegt het niet) en `scroll-insets.tsx` (zet `scroll-padding` op de echte hoogte van de balken plus 8 px en houdt die bij als een balk groeit).
- `src/components/site-header.tsx`: niet meer sticky, alleen BEH, de tabs vanaf 768 px en de taalwissel. `src/app/(store)/[locale]/layout.tsx`: de tabbalk staat in de broncode direct na de kop (de tabvolgorde en een schermlezer komen hem daar tegen), met een lege ruimte na de footer zo hoog als de balk.
- `src/app/globals.css`: `scroll-padding` als terugval voor de eerste weergave (0,5rem boven, 4,5rem onder, vanaf 768 px 0,5rem), en de regels voor de tablabels: `hyphens: auto` en `overflow-wrap: anywhere`, zodat een te lang woord wordt afgebroken ("Fripe-rie") in plaats van afgesneden. De terugval geldt ook in het dashboard, dat `globals.css` deelt; daardoor is `verify:header` daar nu al 0 (zie onder).
- `DESIGN.md`: de tokens `tab-selected` en `tab-bar` en een stuk "Navigatie van de winkel (ronde 5, Onglets)" bij Components. `lint:design` is groen.
- `/ontwerp/navigatie` is weg, met een permanente doorverwijzing naar `/` (`next.config.ts`; gemeten: 308 naar `/`). De iconen en `ScrollInsets` zijn uit de ontwerppagina naar `src/components/nav/` verhuisd. De uitzondering voor `dialog.sheet` in `src/app/(ontwerp)/ontwerp/ontwerp.css` is teruggedraaid, want het onderblad bestaat niet meer.
- `src/components/locale-switcher.tsx`: de taalwissel breekt niet meer over twee regels en krimpt niet.
- Drie kleine herstellingen buiten de navigatie, omdat de pagina anders breder werd dan het scherm bij 200 % tekst en de tabbalk dan deels buiten beeld viel: de kop van de accueil mag een te lang woord afbreken (`break-words`), de twee kolommen van de fiche krijgen `min-w-0` (de fotostrook duwde de pagina opzij), en tussen de prijs van een lot en "pour le lot" staat een echte spatie, zodat dat stuk naar de volgende regel mag.
- `src/components/checkout/checkout-form.tsx`: de lege kassa is minstens zo hoog als het skelet ervoor. Door de lagere kop stond de footer nu net onder het eerste scherm en sprong hij in beeld zodra bleek dat de mand leeg was (CLS 0,0277 op `commander`, een nieuwe fout). Ronde 11 ontwerpt dit scherm opnieuw.
- `.claude/skills/beh-domain/SKILL.md`: retrait staat niet meer vooraf gekozen (op opdracht van Amine). `CLAUDE.md`, Poorten: `verify:header` bij de poorten met een server en bij de poorten die niet mogen stijgen.
- Niet meer gebruikt, maar niet verwijderd omdat er niets weg mag zonder te vragen: `src/components/cart/cart-link.tsx` (de oude mandlink in de kop) en de sleutels `common.nav.pretAPorter`, `common.nav.boutique` en `common.nav.home` in `fr.json` en `ar.json`. Mag ik die weghalen?

### Tablabels bij 200 % tekst

Gemeten met een eigen Playwright-script op 360 en 320 px, fr en ar, op Accueil, Friperie, Prêt-à-porter, een lot, een stuk, het panier en La boutique, met 100 % en 200 % tekst.

- Niets afgesneden, op geen enkele pagina en breedte.
- Hooguit twee regels: "Friperie" en "Boutique" op twee regels (afgebroken), "Panier" op twee regels op 320 px, "Neuf" op één regel. In het Arabisch alles op één regel, behalve "فريبري" op twee regels op 320 px.
- De tabbalk is dan 129 tot 142 px hoog, tegen 64 px plus de veilige zone bij 100 %.
- De gekozen tab klopt op elke pagina (een lot onder Friperie, een stuk onder Neuf), op Accueil is geen tab gekozen, op `commander` is er geen tabbalk, de badge zegt "Panier, 1 article" na een toevoeging, en op 1024 px staat de tabbalk niet in beeld en staan de vier tabs in de kop.
- Blijft over, voor ronde 13: op 320 px met 200 % tekst is de accueil 2 px breder dan het scherm door de twee ingangskaarten.

### Metingen na het doorvoeren

- `npm run gates`: groen (alle negen). `npm run build`: groen.
- `npm run verify:header` met het tijdelijke testaccount voor het dashboard: 68 fouten, was 1185. Winkel op 360 px: 0 (was 248). Op 390 px: 0 (was 261). Op 360 px met 200 % tekst: 68 (was 655). Dashboard: 0 (was 21).
- De 68 overgebleven fouten staan allemaal op 360 px met 200 % tekst, op schermen die in een latere ronde aan de beurt zijn: de accueil in fr en ar (8, ronde 13), Prêt-à-porter in fr en ar (48, ronde 7) en Friperie in ar (12, ronde 7). Oorzaak: een productkaart of ingangskaart is dan 609 tot 856 px hoog, hoger dan de ruimte tussen de bovenrand en de tabbalk. Chrome zet een element dat niet past in het midden, waardoor de bovenkant van de kaart boven het scherm valt. Ronde 7 maakt de kaarten kleiner (twee kolommen).
- `npm run measure`: 9 fouten, gelijk aan de basis. Een taak boven 50 ms op alle 8 geladen pagina's (184 tot 238 ms bij de tweede meting; de eerste gaf één keer 422 ms op het panier) en CLS op het panier, nu 0,0049 (was 0,0025): de footer schuift 12 px op wanneer de mand gelezen is, en er staat nu meer footer in het eerste scherm. Geen horizontale scroll, geen tikdoel onder 48 px. Gewicht: 211 KB (accueil fr) tot 281 KB (lot ar), letters 17 KB in fr en 47 KB in ar.
- Niet gedaan in deze stap: Lighthouse, `shots`, een test op een echte gsm.

### Nieuwe teksten bij het doorvoeren

De Arabische tekst moet nagelezen worden door een moedertaalspreker voor hij online gaat.

| Sleutel | fr | ar |
| --- | --- | --- |
| `common.nav.tabNeuf` | Neuf | جديد (nieuw, nalezen) |
| `common.nav.tabBoutique` | Boutique | المحل (stond al in `common.nav.boutique`) |

"Menu" en "Fermer" van versie 3 zijn niet in de site gekomen.

## Voor de keuze

## Vandaag

`verify:header` (nieuw, zie onder) meet de kop van de winkel op 360 en 390 px op 181 px hoog, en op 360 px met 200 % tekst op 569 px, dat is 73 % van een scherm van 780 px. De kop is sticky en de site heeft geen `scroll-padding`. Gevolg: na de link "Aller au contenu" of een sprong naar een kop valt de kop van de pagina onder de menubalk, op alle 26 winkelpagina's (13 pagina's, fr en ar).

## Referenties

Bekeken in Chromium met Playwright, als Pixel 7, niet ingelogd, alleen de noodzakelijke cookies. Screenshots staan alleen in mijn kladmap, niet in de repo.

- Vinted (mobiel web, `vinted.fr/catalog`): een sticky kop van 53 px met logo en menuknop, daaronder een tweede sticky rij van 52 px met de categoriekeuze en het zoekveld. Geen onderste tabbalk op het web. Het menu opent als een modaal venster (`role="dialog"`, `aria-modal`). De taal ("FR") zit in het menu. Wat we leren: twee sticky rijen kosten al 105 px; de menuknop is 58 × 44 px, kleiner dan onze 48.
- Too Good To Go (web, `toogoodtogo.com/fr`): een vaste kop van 83 px met logo, een knop "Téléchargez l'application" en een menuknop; het menu is een venster over het hele scherm met grote regels en de taal ("FR") onderaan. Wat we leren: hun web is een folder voor de app; de tabbalk van de app heb ik in een browser niet kunnen zien.
- Material 3, navigation bar (`m3.material.io/components/navigation-bar/guidelines`, gelezen): drie tot vijf bestemmingen, altijd met label, een gevuld icoon voor de gekozen bestemming, niet voor desktop ("use a navigation rail or tabs"), labels niet afbreken of afknippen, de balk niet verbergen bij scrollen als een schermlezer aanstaat. Niet in het plan, wel de bron voor versie 1.
- Zalando (`zalando.fr`): niet gezien. Na de cookiemelding laadde de pagina niet binnen 45 seconden, twee keer geprobeerd. Op het eerste beeld alleen een kop met het logo in het midden.
- Jumia (`jumia.dz`, en `jumia.com.eg/ar` voor het Arabisch): niet gezien. Beide gaven een controlepagina ("Un instant…", "لحظة…") die een automatische browser niet voorbij komt.

Dus twee van de vier referenties uit het plan echt bestudeerd, plus Material 3. Het draaiboek vraagt er vier tot zes.

## De drie versies

Alle drie tonen dezelfde pagina Friperie in fr en ar, met de tekst, de zes lots uit de seed en het stuk over prêt-à-porter. Overal: tikdoelen van 48 px, de mand met een groene telbadge (nooit rood) en het aantal in de naam van de link ("Panier, 2 articles"), de taalwissel als woord in de andere taal, `aria-current="page"` op de gekozen bestemming, alles gespiegeld in RTL. Geen blur meer achter de kop (vandaag `backdrop-blur`, in strijd met "geen blur op inhoud" op de gsm).

1. Onglets. Een onderste tabbalk met Friperie, Prêt-à-porter, Panier en La boutique, elk met een icoon en een label van 13 px; de gekozen tab heeft een gevuld icoon en een vet label. De kop met alleen BEH en de taal scrolt mee weg, dus bovenaan bedekt niets een kop. Vanaf 768 px staan de vier bestemmingen in de kop en verdwijnt de tabbalk. Scherm: `1-onglets-ar.png`.
2. Segment. Een eerste rij met BEH, La boutique en de taal, die wegscrolt; een sticky rij met een segmentknop Friperie | Prêt-à-porter en de mand. Scherm: `2-segment-fr.png`.
3. Feuille. Eén sticky rij met Menu, BEH, de taal en de mand. Het menu is een onderblad: een `<dialog>` met `showModal()`, sluiten met Esc, de knop Fermer, een tik naast het blad, vegen naar beneden en de terugknop van Android. Openen 320 ms ease-out, sluiten 220 ms, alleen `transform` en `opacity`; met `prefers-reduced-motion` alleen vervagen. Scherm: `3-feuille-fr-ouvert.png`.

De `scroll-padding` volgt in alle drie de echte hoogte van de balken (`scroll-insets.tsx`, een ResizeObserver, plus 8 px), zodat een balk die groeit bij 200 % tekst niets bedekt.

## De nieuwe controle: verify:header

Afgesproken in ronde 1, gebouwd in deze ronde.

- `scripts/gates/lib/header-check.ts`: drie rondes in de pagina. Elke h1, h2, h3, elk element met `tabindex="-1"` en elk doel van een link binnen de pagina wordt naar boven gescrold zoals een sprong naar een anker; het mag niet onder een vaste balk boven of onder liggen. Daarna elk focusbaar element in volgorde van boven af (Tab) en van onder af (Shift+Tab); het mag met zijn focusring niet onder een balk boven of onder liggen. Een balk is een zichtbaar `fixed`- of `sticky`-element van minstens de halve breedte dat het scherm niet helemaal vult.
- `scripts/gates/header.ts`, `npm run verify:header`: met een productiebuild op poort 3210, alle winkelpagina's in fr en ar op 360 en 390 px, nog eens op 360 px met 200 % tekst, en het dashboard met dezelfde login als `measure`. Paden als argument vervangen de winkelpagina's, voor een ontwerppagina. Voor de pagina's draait een zelftest (een sticky kop zonder en met `scroll-padding`); gaat die niet rood op de slechte pagina, dan stopt de poort.
- `tests/header-check.test.ts`, in `npm test` (dus in `npm run gates`): elf gevallen op vaste HTML, zonder server. Rood moet: sticky kop zonder `scroll-padding`, vaste kop zonder, vaste balk onderaan zonder `scroll-padding-bottom`, een kop die groeit tot meer dan het halve scherm, de laatste kop van een pagina onder een tabbalk, een focusring die onder de balk valt terwijl het element zelf vrij is. Groen moet: dezelfde pagina's met genoeg `scroll-padding`, een lange pagina met één link bovenaan, en een onzichtbaar vast vlak (`opacity: 0`).
- Twee fouten in mijn eerste versie, gevonden op de meting van vandaag: een balk hoger dan het halve scherm telde niet mee (de kop van 569 px bij 200 % tekst gaf daardoor groen), en `focus()` op een element dat de focus al had scrolde niet (vals rood op `/admin/chiffres`). Beide hersteld; ik heb nagekeken dat de twee bijbehorende tests rood worden met de oude code.
- Daarna een onafhankelijke review door een aparte agent, die zelf fixtures draaide. Hersteld na die review: de sprong naar de laatste kop keek niet naar een tabbalk onderaan; de focusring telde niet mee; een onzichtbaar vast vlak telde als balk (vals rood). Bewust niet gedekt, en zo in de code beschreven: een balk die pas vast wordt via een scroll-listener (de controle draait in één stap, zonder scroll-events; de winkel heeft er geen), een zwevende knop smaller dan het halve scherm, en de verborgen link "Aller au contenu".
- Chrome scrolt een element bij de focus alleen als het buiten beeld staat, en zet het dan in het midden. Een element dat in beeld staat maar onder een balk, blijft staan. Dat is het geval dat de controle vangt, en waarom de vaste HTML in de test een dichte lijst links heeft.

Basismeting op de site van vandaag, met de herstelde controle (rood, een bekende fout uit de audit): 1185 fouten.

| Wat | Pagina's met een fout | Koppen | Tab vooruit | Tab terug |
| --- | --- | --- | --- | --- |
| winkel 360 px | 26 van 26 | 162 van 266 | 18 van 234 | 68 van 234 |
| winkel 390 px | 26 van 26 | 162 van 266 | 18 van 234 | 81 van 234 |
| winkel 360 px, 200 % | 26 van 26 | 266 van 266 | 155 van 234 | 234 van 234 |
| dashboard 360 px | 4 van 6 | 0 van 40 | 21 van 116 | 0 van 116 |

In het dashboard bedekt de onderste tabbalk velden en knoppen bij Tab vooruit (`/admin`, `/admin/produits`, beide nieuwe producten). Dat hoort bij ronde 6.

## Metingen

Op een productiebuild, poort 3210.

- `verify:header` op de ontwerppagina, de drie versies in fr en ar, op 360 en 390 px en op 360 px met 200 % tekst: 0 fouten, telkens 4 sprongdoelen en 12 tot 15 focusstops nagekeken. Ook na het wisselen met de toetsen 1, 2 en 3 zonder herladen: 0 fouten (de review vond dat `scroll-padding` dan bij de vorige versie bleef hangen; hersteld, `scroll-insets.tsx` kijkt nu opnieuw als de pagina verandert).
- Detector van Impeccable 4.11.1, niet ingelogd (`whoami`: "Not signed in"), `DO_NOT_TRACK=1`, alleen seed-data. 390 × 844: één bevinding per versie in fr, "straggler" ("couleur." alleen op de laatste regel van de inleiding van prêt-à-porter), dat is de tekst en niet de navigatie; 0 in ar. 1280 × 800: 0 voor alle zes. Ter controle `/fr`: 3 bevindingen (twee keer straggler, kicker-above-heading). De detector ziet alleen de begintoestand, dus niet het open onderblad.
- Tikdoelen onder 48 px: 0 in alle twaalf combinaties (drie versies, twee talen, 360 en 390 px), ook met 200 % tekst en met het onderblad open. Horizontaal scrollen: geen.
- Hoogte van wat vast blijft staan, 360 px:

  | Versie | 100 % tekst | 200 % tekst fr | 200 % tekst ar |
  | --- | --- | --- | --- |
  | 1 Onglets (onder) | 65 px | 175 px | 142 px |
  | 2 Segment (boven) | 65 px | 140 px | 129 px |
  | 3 Feuille (boven) | 57 px | 113 px | 113 px |
  | vandaag (boven) | 181 px | 569 px | niet apart gemeten |

- Bij 200 % tekst in versie 1 lopen de labels over meer regels ("Prêt-à-porter" op drie) en wordt "La boutique" aan de rand afgesneden. Material 3 zegt: niet afbreken, niet afknippen. Dit is het grootste probleem van versie 1.
- Toetsenbord: elke focusstop toont een ring. Volgorde in versie 1: Aller au contenu, BEH, de taal, de vier tabs, dan de lots (de tabbalk staat in de code vóór de inhoud, hoewel hij onderaan vast staat). In versie 2: na de taal Friperie, Prêt-à-porter, de mand. In versie 3: Menu, BEH, de taal, de mand.
- Onderblad (versie 3), fr en ar: na het openen staat de focus op Fermer; Esc sluit en zet de focus terug op Menu; de terugknop sluit het blad en blijft op dezelfde pagina; vegen naar beneden sluit; een tik naast het blad sluit. Niet getest op een echte Android, alleen in Chromium met een aanraakscherm-emulatie en de muis voor het vegen.
- Laden met de CPU 4x vertraagd en 1,6 Mbit/s, koude cache, 360 px: 152 tot 154 KB in fr en 182 tot 183 KB in ar per versie (letters 17 KB in fr, 47 KB in ar; script 118 KB); FCP 692 tot 760 ms; CLS 0; langste taak 170 tot 206 ms, de hydratatie, zoals op de winkel.
- Met `prefers-reduced-motion`: het blad vervaagt in 180 ms en schuift niet (gemeten: `transition opacity 0.18s`, `transform none`). Eerst was dat 0,01 ms, omdat de regel voor minder beweging in `ontwerp.css` met `!important` alles overschreef; die regel slaat het blad nu over.
- Onderblad openen met de CPU 4x vertraagd: 54 en 55 frames in 900 ms, één frame van 50 ms (fr) en 33 ms (ar) bij de tik zelf, daarna onder 20 ms; CLS 0.
- Lighthouse mobiel op de zes combinaties: prestaties 98 tot 100, toegankelijkheid 100, CLS 0.
- Fouten in de console: 0.
- `npm run gates`: groen (48 tests, waarvan 11 voor `verify:header`).

## Niet gedaan

- Zalando en Jumia niet gezien (zie Referenties).
- Geen nakijken van de beweging door een aparte reviewer; alleen de frametijden en de gemeten duur hierboven. De onafhankelijke review keek wel naar de duur en de eigenschappen van de overgang (openen 0,32 s ease-out, sluiten 0,22 s, alleen transform, overlay en display).
- Het onderblad niet op een echte gsm getest.
- `verify:header` staat niet in `npm run gates`, omdat het een server nodig heeft; alleen de zelftest draait daar.

## Andere wijzigingen

- `scripts/gates/lighthouse.mjs`: paden als argument vervangen de vaste lijst (voor de ontwerppagina), en de naam van het rapport vervangt elk teken buiten letters, cijfers, punt en streep door `_` (een `?` mag niet in een bestandsnaam op Windows).
- `package.json`: `verify:header`.
- `src/app/(ontwerp)/ontwerp/ontwerp.css`: de regel voor minder beweging slaat `dialog.sheet` over.
- Risico voor later, uit de review, niet getest: in de echte winkel navigeert een link in het blad wel, en dan kan `history.back()` bij het sluiten in de weg zitten van die navigatie. Bij het doorvoeren testen.

## Nieuwe teksten

Staan alleen op de ontwerppagina, alleen in versie 3. De Arabische teksten moeten nagelezen worden door een moedertaalspreker voor ze online gaan.

| Waar | fr | ar |
| --- | --- | --- |
| Knop en titel van het menu | Menu | القائمة |
| Sluiten van het onderblad | Fermer | إغلاق |

## Oordeel naast de referenties

- Onglets haalt het doel het best: de twee gammes, de mand met het aantal en La boutique staan altijd in beeld met hun naam, onder de duim, en bovenaan bedekt niets een kop. Vinted en Too Good To Go doen dit op het web niet, wel in hun apps; Material 3 beschrijft precies dit patroon. Zwak: 200 % tekst (zie Metingen), op de accueil is geen tab gekozen want er is geen tab Accueil, en een vaste balk onderaan botst met de afspraak van ronde 4 voor formulieren.
- Segment ligt het dichtst bij de site van vandaag en bij Vinted (een tweede sticky rij), maar met 65 px in plaats van hun 105 px. De twee gammes en de mand blijven in beeld; de taal en La boutique scrollen weg. Zwak: op het panier, La boutique en commander is geen segment gekozen, en een segmentknop zonder keuze leest vreemd.
- Feuille is het kleinst en het rustigst, en het patroon van Vinted en Too Good To Go op het web. Maar de gammes zitten achter een tik, dus het doel "binnen tien seconden de twee gammes zien" haalt het niet, behalve op de accueil, waar ze in de pagina staan.
- Mijn voorstel: Onglets. Op `commander` verdwijnt de tabbalk (geen vaste balk in formulieren). Voor 200 % tekst probeer ik bij het doorvoeren de labels op twee regels te laten passen zonder afknippen; lukt dat niet, dan is "Boutique" in plaats van "La boutique" een vraag voor jou.

## Wat Amine moet beslissen

1. Welke versie, of welke mengeling.
2. Bij Onglets: de tabbalk weg op `commander`, en ook op de fiche, waar ronde 9 een knop "Ajouter au panier" krijgt?
3. Bij Onglets: op de accueil geen gekozen tab (BEH brengt je terug), of een vijfde tab Accueil?
4. `verify:header` is rood op de site van vandaag (1185 fouten). Ik stel voor dat het meetelt zoals `measure`: een ronde mag het aantal niet laten stijgen, en de ronde die de kop doorvoert maakt het groen voor de winkel. Het dashboard (21) volgt in ronde 6.
