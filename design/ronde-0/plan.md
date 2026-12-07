# Plan in rondes: winkel en dashboard naar het niveau van het draaiboek

Stand: 7 december 2026, na ronde 6. Gebouwd: de ontwerppagina van ronde 0, de poorten van ronde 1, de formatter van ronde 2, de huisstijl in tokens van ronde 3, de bouwstenen Registre van ronde 4, de tabbalk Onglets van ronde 5 en het skelet Comptoir van het dashboard in ronde 6. Eerst gaat de site online, daarna ronde 7.

## Uitgangspunten

- Eén onderdeel per ronde, voor de winkel en het dashboard samen in één lijst. De rondes wisselen tussen de twee oppervlakken, zodat geen van beide maanden achterblijft.
- Elke ronde eindigt met een STOP: hooguit drie screenshots, de cijfers, een eerlijk oordeel naast de referenties, en wat ik van jou nodig heb. Niets online, niets gecommit zonder akkoord.
- Ontwerprondes hebben twee à drie echt verschillende versies achter een keuzeschakelaar (toetsen 1 tot 3) op `/ontwerp/<onderdeel>`. Techniekrondes hebben geen versies.
- "Hoger niveau" betekent voor BEH: scherper, sneller en betrouwbaarder op een goedkope Android met mobiele data. Geen video, geen WebGL, geen blur op inhoud.
- De volgorde: eerst de poorten en de bedragen (anders meten we niets en blijft "4.500 د.ج." staan), dan de huisstijl en de bouwstenen die alle schermen delen, dan de schermen naar belang voor de verkoop en voor het dagelijkse werk van de gérante, dan de twee nieuwe functies, dan de afwerking.
- Referenties studeren we voor de techniek, nooit voor het beeld of de code. De namen per ronde zijn een startlijst; welke techniek we er precies uit halen, staat pas in het rapport van die ronde.

## Overzicht

| Ronde | Onderdeel | Oppervlak | Soort |
| --- | --- | --- | --- |
| 0 | Werkregels, anti-AI-check, drie richtingen | beide | STOP: keuze van de richting |
| 1 | Poorten en meetbasis | beide | techniek |
| 2 | Bedragen en datums | beide | techniek |
| 3 | Huisstijl in tokens: kleur, letters, rondingen | beide | ontwerp |
| 4 | Knoppen, velden, keuzes en tikdoelen | beide | ontwerp |
| 5 | Navigatie van de winkel | winkel | ontwerp |
| 6 | Skelet van het dashboard: tabbalk, zijbalk, réglages | dashboard | ontwerp |
| 7 | Catalogus: friperie en prêt-à-porter | winkel | ontwerp |
| 8 | Commandes | dashboard | ontwerp |
| 9 | Fiche produit | winkel | ontwerp |
| 10 | Produits en foto's | dashboard | ontwerp |
| 11 | Panier, commander, bevestiging, retrouver | winkel | ontwerp |
| 12 | Deelknop en annonce voor Ouedkniss | dashboard | functie en ontwerp |
| 13 | Accueil, la boutique, footer en 404 | winkel | ontwerp |
| 14 | Clientes en chiffres | dashboard | ontwerp |
| 15 | AI-modelfoto's | beide | functie en ontwerp |
| 16 | Afwerking en eindmeting | beide | techniek |

## Ronde 0: werkregels, anti-AI-check, drie richtingen (deze sessie)

- Geleverd: `CLAUDE.md`, `docs/belvi-designdraaiboek.md`, `design/ronde-0/audit.md` met zes samengestelde screenshots, de ontwerppagina `/ontwerp/richtingen` met eigen fontsubsets (drie screenshots `richting-1-schermen.png` tot `richting-3-schermen.png`), dit plan.
- STOP: jij kiest één richting (eventueel met aanpassingen). Daarna wordt die richting de bron voor `DESIGN.md` in ronde 3.

## Ronde 1: poorten en meetbasis (techniek)

Doel: vóór er een pixel verandert, kan elke volgende ronde bewijzen dat ze beter is en niets brak.

- Testrunner zonder nieuwe afhankelijkheid: `node --test` via het bestaande `tsx` (`tsx --test`).
- `test:copy`: weigert in `messages/*.json` em-dashes, "Oups", "Une erreur est survenue", gewone spaties in bedragen, en een lijst verboden zinnen in het Frans. Zinslengte als waarschuwing, met de juridische pagina's (`cgv`, `retours`, `confidentialite`) uitgezonderd.
- `contrast`: leest de tokens uit `src/app/globals.css` en meet een vaste lijst echte paren (tekst op grond, knoptekst op knop, gedempte tekst, focusring, foutkleur). Faalt onder 4,5:1 of 3:1.
- `verify:rtl`: weigert fysieke richtingsklassen in `src` (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`) waar een logische variant bestaat.
- `shots`: Playwright-script dat elke route in fr en ar op 360 en 390 breed fotografeert, op een productiebuild, na `document.fonts.ready`, bij een tweede bezoek. Het script van ronde 0 staat buiten de repo en wordt hier netjes overgenomen.
- `measure`: zelfde script, met CPU 4x vertraagd en een trage verbinding: gewicht per pagina en per soort, LCP, CLS, langste taak, tikdoelen onder 48 px, horizontale scroll.
- `lint:design`: `@google/design.md` 0.4.0 tegen `DESIGN.md` (pas zinvol vanaf ronde 3; het script komt nu al).
- Lighthouse mobiel: alleen als je akkoord geeft voor de installatie.
- Nodig van jou: akkoord voor `@playwright/test` en `@google/design.md` als devDependencies (zie de lijst onderaan), en of Lighthouse erbij mag.
- Klaar als: alle poorten draaien op de huidige site en tonen de bekende fouten uit de audit (dat bewijst dat ze werken).
- Stand (6 december 2026): gebouwd, wacht op akkoord. Uitkomst en meetbasis in `design/ronde-1/meting.md`. Afwijkingen van dit plan: `lighthouse` is een `.mjs`-script met `node` (Lighthouse 13.7.0); `npm run gates` bundelt de poorten zonder server; het dashboard in `shots` en `measure` logt in met `SHOTS_ADMIN_USERNAME` en `SHOTS_ADMIN_PASSWORD_FILE`. De controle "kop onder de vaste menubalk" is niet gebouwd: voorstel ronde 5.

## Ronde 2: bedragen en datums (techniek)

Doel: elk bedrag is overal `4 500 DA`, op elke telefoon, en breekt nooit over twee regels.

- `formatDzd` in `src/lib/money.ts` herschreven zonder `Intl.NumberFormat`: hele dinars, U+202F tussen de duizendtallen, U+00A0 voor `DA`, Westerse cijfers in beide talen. Vandaag hangt de uitvoer af van de ICU van de browser: Chromium 149 toont op `/ar` `4.500 د.ج.` (gemeten in ronde 0).
- Een tweede functie geeft de delen terug (getal, munt) voor een groot bedrag waar `DA` kleiner staat, en een uitgesproken label voor schermlezers.
- Zelfde output op de server en in de client (de mand rekent in de browser), dus geen hydratieverschil.
- Pushmeldingen (`src/lib/push/notify.ts`) en het dashboard gebruiken dezelfde functie. De CSV-export blijft zonder `DA` (zie `src/lib/admin/leads.ts`).
- Datums: een formatter met een vaste spatie tussen dag en maand, Africa/Algiers, en de woorden "au plus tard le" voor de ophaaltermijn.
- Test: geen gewone spatie in een bedrag of datum, voor 0, 250, 4 500, 12 500, 1 234 567 DA, in fr en ar.
- Nodig van jou: `DA` of `دج` op `/ar` (zie onderaan).
- Stand (6 december 2026): gebouwd, wacht op akkoord. Uitkomst in `design/ronde-2/rapport.md`. Afwijkingen van dit plan: het muntteken staat in één constante per taal (`CURRENCY_SYMBOL`), voorlopig `DA` in beide talen; datums staan in een eigen bestand, `src/lib/dates.ts`; tellers en het percentage op `/admin/chiffres` gaan ook door `money.ts`.

## Ronde 3: huisstijl in tokens (ontwerp)

Doel: de gekozen richting zit in één bron en de hele site schuift mee, zonder dat een scherm opnieuw getekend wordt.

- `DESIGN.md` uit de gekozen richting: 4 à 6 kleuren met een naam, de rondingenschaal, de letterschaal voor Latijn en Arabisch, schaduwen (zo goed als geen), focusring, foutkleur.
- Letters als eigen subsets met U+202F via `next/font/local`, met `display: optional` en `adjustFontFallback: false` (zie Letters onderaan). De Latijnse en Arabische bestanden apart, zodat `/fr` geen Arabisch laadt.
- Tokens naar `@theme` in `src/app/globals.css`; letters wisselen in de drie root layouts (`(store)`, `(admin)`, `(admin-login)`); `themeColor` en `src/app/manifest.ts`; de PWA-iconen opnieuw uit de SVG (vandaag terracotta).
- Versies: drie afstemmingen van de gekozen richting (bijvoorbeeld de temperatuur van de neutralen en de sterkte van de merkkleur), elk getoond op drie echte schermen: accueil, friperie en de bestellingenlijst.
- Meten: `contrast`, `lint:design`, gewicht van de letters per taal (vandaag 48 KB letters op `/fr` en 193 KB op `/ar`, gemeten in ronde 0), CLS op `/ar` (vandaag 0,03).
- Stand (6 december 2026): afstemming 2, Sapin, gekozen en doorgevoerd; `/ontwerp/richtingen` en `/ontwerp/huisstijl` zijn weg met een permanente doorverwijzing naar `/`. Uitkomst in `design/ronde-3/rapport.md`. Afwijkingen van dit plan: afstemming 1 staat al in `DESIGN.md` en `globals.css` (anders kon `contrast` niet groen worden); de drie afstemmingen verschillen in de temperatuur van de neutralen en het groen; de tegel staat nog niet op de echte schermen.

## Ronde 4: knoppen, velden, keuzes en tikdoelen (ontwerp)

Doel: één systeem van bouwstenen voor beide oppervlakken, elk tikdoel minstens 48 × 48 px.

- Knoppen uit één component: hoofdknop, tweede knop, stille knop; maten 48 en 56; eerst de draaier tonen en dan de actie starten; de knop blijft focusbaar.
- Velden: label boven het veld, hulptekst, fout bij het veld met een teken en een verborgen "Erreur :", keuren bij het verlaten, leeg pas bij het versturen.
- Keuzes: radio's en vinkjes waarvan de hele rij het tikdoel is (vandaag 20 px hoog in `commander`), segmentknoppen, chips met tekst.
- Referenties: GOV.UK Design System (formulieren), Vinted (chips en filters), Things 3 (rust door lijnen).
- Meten: tikdoelen via `measure`, focus met het toetsenbord, 200 % tekst.
- Stand (6 december 2026): Registre gekozen en doorgevoerd op alle formulieren en keuzes van winkel en dashboard; `--spacing-tap` is 48 px; `/ontwerp/bouwstenen` is weg met een permanente doorverwijzing naar `/`. `measure` vindt op geen van de 64 schermen nog een tikdoel onder 48 px. Uitkomst in `design/ronde-4/rapport.md`. Afwijkingen van dit plan: retrait of livraison is niet vooraf gekozen (keuze van Amine, naar GOV.UK); de footerlinks en de link naar de winkel in het dashboard zijn alvast 48 px hoog.

## Ronde 5: navigatie van de winkel (ontwerp)

Doel: binnen tien seconden ziet een klant de twee gammes, haar mand en de taalwissel, zonder dat de kop drie regels hoog wordt op 360 px.

- Vandaag breekt de kop op 360 px in drie rijen (merk, drie links, taal en mand): zie `winkel-1-accueil.png`.
- Versies: (1) onderste tabbalk met Friperie, Prêt-à-porter, Panier en La boutique, kop met alleen merk en taal; (2) compacte kop met een segmentknop Friperie | Prêt-à-porter en de mand; (3) compacte kop en een menu in een onderblad.
- RTL gespiegeld, de mand met een telbadge zonder rood, de taalwissel als woord ("العربية" / "Français").
- Referenties: Vinted, Zalando, Too Good To Go, de webversie van Jumia.
- Stand (6 december 2026): Onglets gekozen en doorgevoerd in de winkel: een tabbalk onderaan met Friperie, Neuf, Panier en Boutique, niet op `commander`; de kop is niet meer sticky; `/ontwerp/navigatie` is weg met een permanente doorverwijzing naar `/`. De controle "kop onder de vaste menubalk" is `npm run verify:header`, met een zelftest in `npm test`: 68 fouten, was 1185; wat overblijft staat op 360 px met 200 % tekst op de accueil (ronde 13) en de catalogus (ronde 7); het dashboard is 0. Uitkomst in `design/ronde-5/rapport.md`. Afwijkingen van dit plan: Zalando en Jumia niet gezien (laadde niet, en een controlepagina tegen automatische browsers); Material 3 als extra referentie; kortere tablabels ("Neuf", "Boutique") dan de paginatitels, op vraag van Amine.

## Ronde 6: skelet van het dashboard (ontwerp)

Doel: de gérante ziet bij het openen eerst wat er te doen is, niet een uitleg over meldingen.

- Vandaag staat het vak "Notifications de nouvelle commande" boven de bestellingen, met tekst voor een ontwikkelaar (`npm run push:keys`, `.env.local`): zie `dashboard-1-commandes-gsm.png`.
- Gsm: de onderste tabbalk (Commandes, Clientes, Produits, Chiffres) met een gevuld icoon voor de gekozen tab. Een rondje met haar initiaal rechtsboven opent "Réglages": meldingen aanzetten, installeren, afmelden, terug naar de winkel.
- Pc vanaf 1024 px: een zijbalk in plaats van de tabbalk, en lijst en detail naast elkaar. Vandaag is de pc-weergave een gsm-kolom in het midden: zie `dashboard-3-pc.png`.
- Ontwikkelaarstekst verdwijnt van haar scherm; ontbrekende sleutels worden een regel in de serverlog en een rustige zin in Réglages.
- Referenties: Linear (zijbalk), Shopify-app (bestellingen op de gsm), NHS App (instellingen via je profiel).
- Stand (7 december 2026): Comptoir gekozen en doorgevoerd: een tabbalk op de gsm, een zijbalk van 256 px vanaf 1024 px, Réglages als eigen scherm (`/admin/reglages`) achter haar initiaal, geen tekst voor een ontwikkelaar op haar scherm (ontbrekende sleutels zijn een regel in de serverlog); `/ontwerp/dashboard` is weg met een permanente doorverwijzing naar `/`. `domCheck` vergelijkt nu met de breedte van het toestel; `measure` blijft op 9 fouten, de nieuwe basis. `verify:header` op het dashboard: 0, was 21. Uitkomst in `design/ronde-6/rapport.md`. Afwijkingen van dit plan: Material 3 (list-detail) en de Apple HIG (zijbalken) als extra referenties; lijst en detail naast elkaar op de pc verschuiven naar ronde 8, met de bestellingen zelf.

## Ronde 7: catalogus (ontwerp)

Doel: een klant vergelijkt de loten op gewicht en prijs zonder te scrollen door grote lege kaarten.

- Friperie: het gewicht is het belangrijkste feit van een lot. Versies tussen een lijst met rijen, een raster van twee kolommen en de vorm die de gekozen richting voorstelt.
- Prêt-à-porter: foto eerst, twee kolommen, merk, prijs en maten; filters (categorie, maat) in een onderblad met `<dialog>`.
- Toestanden: laden met een skelet, leeg met een volgende stap, fout met wat je nu kan doen. Vandaag heeft de winkel geen `loading.tsx` en geen `error.tsx`.
- Foto's: vaste verhouding blijft, `sizes` per rasterbreedte, AVIF of WebP.
- Referenties: Vinted, Depop, Zara (productraster), Too Good To Go (lijsten).

## Ronde 8: commandes (ontwerp)

Doel: de gérante ziet in één blik welke bestelling eerst moet en kan bellen met één tik.

- Lijst in plaats van grote kaarten: nummer, naam, totaal, retrait of livraison, leeftijd, status in woorden.
- Detail: een onderblad of eigen pagina op de gsm, een paneel naast de lijst op de pc. Eén hoofdknop per status (Confirmer, Marquer prête, ...), Appeler en WhatsApp als tweede knoppen, annuleren met een motief in een onderblad.
- Filters als horizontale segmentknoppen met tellers in plaats van acht chips op drie rijen. De filters zijn de groepen van Journée uit ronde 6, in de volgorde van het werk: À confirmer, À préparer, À remettre en boutique, En livraison (keuze van Amine).
- Uit ronde 6: lijst en detail naast elkaar vanaf 1024 px, met één `h1` per scherm (het detail krijgt een `h2`); en de afhaaltermijn in het detail, die bij 200 % tekst breder is dan het scherm omdat `formatDateTime` alleen vaste spaties gebruikt (een keuze over de formatter, ook voor de bevestiging in ronde 11).
- Leeg: één zin en één volgende stap (bijvoorbeeld een product delen, zie ronde 12).
- Referenties: Shopify-app, Stripe Dashboard (statuswoorden), Flighty (een statuszin boven de cijfers).

## Ronde 9: fiche produit (ontwerp)

Doel: maat, kleur, prijs en "ajouter au panier" passen op het eerste scherm van een 360 px-telefoon.

- Galerij met CSS scroll-snap, zonder bibliotheek; plaats voorzien voor het label van een AI-foto (ronde 15).
- Maat en kleur als chips met de voorraad in woorden; een vaste balk onderaan met prijs en de knop.
- Lot: gewicht, voor wie, wat erin zit en wat niet (geen maat, geen keuze per stuk).
- Referenties: Zara, Uniqlo (maatkeuze), Vinted (fiche).

## Ronde 10: produits en foto's (ontwerp)

Doel: een nieuw product met foto's staat in minder dan twee minuten online vanaf de telefoon.

- Lijst met foto, prijs, voorraad en een echte schakelaar "En vente" die toont wat bewaard is.
- De twee formulieren (lot, pièce) in secties; foto's nemen met de camera, volgorde slepen, de eerste is de omslag; de variantbewerker als rijen.
- Toestanden: bewaren, bewaard, fout per veld.
- Referenties: Vinted (een artikel plaatsen), Shopify-app (producten), Ouedkniss (de gewoontes van haar klanten).

## Ronde 11: panier, commander, bevestiging, retrouver (ontwerp)

Doel: een bestelling plaatsen kost één scherm en geen enkele verrassing over de prijs.

- Mand als lijst; commander in secties (manier, bestemming, contact, overzicht) met de manier als twee grote keuzes.
- Wilaya en commune: native `<select>` of een onderblad met zoeken (69 wilaya's, 1 541 gemeenten). Telefoon met `inputmode="tel"` en `autocomplete`.
- Bevestiging: "Merci, Lynda." met het nummer, wat er nu gebeurt en wanneer, zonder confetti.
- Retrouver: nummer en telefoon, fout zegt wat je kan doen.
- Referenties: GOV.UK (one thing per page als tegenpool), Shopify Checkout, Too Good To Go.

## Ronde 12: delen en Ouedkniss per product (functie en ontwerp)

Doel: de gérante zet een stuk op WhatsApp, Instagram of Ouedkniss in minder dan een minuut, zonder iets over te typen. Er wordt nooit iets automatisch gepost.

Wat vaststaat (onderzocht op 2026-12-06 in MDN browser-compat-data, de W3C-spec, de broncode van Chromium en WebKit en de publieke pagina's en scripts van Ouedkniss; niets getest op een echt toestel):

- Web Share met bestanden werkt in Chrome Android vanaf 76, Samsung Internet vanaf 11, Safari iOS vanaf 14 (firt.dev zegt 15) en Chrome en Edge op Windows. Firefox Android deelt geen bestanden, Firefox op de pc en Android WebView hebben geen Web Share.
- `navigator.share()` vraagt een tik van de gebruiker en verbruikt die, ook als het daarna mislukt. `navigator.clipboard.writeText()` controleert de tik zonder hem te verbruiken. Dus: eerst de tekst kopiëren, dan delen, in dezelfde handler en zonder iets ervoor af te wachten. De foto's moeten al als `File` klaarliggen voor de tik.
- Chromium neemt `image/jpeg`, `image/png` en `image/webp` aan (niet `image/jpg`), hoogstens 10 bestanden en 50 MiB samen. `canShare()` controleert type, aantal en grootte niet, dus dat doet de app zelf.
- `canShare({ files })` is ook waar op Chrome en Edge voor Windows. Het kan dus niet alleen beslissen tussen gsm en pc.
- Tekst samen met bestanden: wat er aankomt hangt van de ontvangende app af. Voor WhatsApp, Instagram en Facebook is er geen officiële documentatie. Meta noemt voor Instagram alleen JPEG, GIF en PNG, en BEH bewaart foto's alleen als `.webp`.
- Ouedkniss heeft geen publieke API om te posten. De site praat met een ongedocumenteerd `api.ouedkniss.com/graphql`. De import via Excel staat op een route voor het eigen personeel. De CGU (bijgewerkt 10/01/2024) verbieden in art. 9 hergebruik of extractie van inhoud zonder schriftelijke toestemming, en in art. 4.3 het delen van de login.
- Het formulier van Ouedkniss: titel 3 tot 200 tekens met een lijst van toegelaten tekens die U+202F, U+00A0, emoji, gekrulde aanhalingstekens en lange streepjes weigert. Prijs alleen cijfers (`4500`), eenheid DA, type `Fixe`, `Négociable` of `Offert`. Beschrijving zonder limiet in de code van de browser. Tot 50 foto's, in de browser verkleind tot ongeveer 1 600 px. Limieten op de server en in de Android-app zijn niet geverifieerd.

Wat we bouwen:

- In het bewerkscherm van een product één knop `Partager`. Bij het openen van het scherm worden de foto's al opgehaald en als `File` klaargezet (`beh-<slug>-1.jpg`), de knop blijft uitgeschakeld tot ze klaar zijn.
- Gsm (aanraakscherm en `canShare` waar): één tik kopieert de tekst (naam, prijs `4 500 DA`, maat, link naar de winkel) en opent het deelpaneel van de telefoon met alleen de foto's. Daarna één regel: `Texte copié. Collez-le sous les photos.` Op Android 13 en hoger toont het systeem zelf al een melding van het kopiëren.
- Pc of geen bestanden delen: één tik kopieert de tekst en downloadt de foto's een voor een. Chrome vraagt de eerste keer per site of meerdere downloads mogen. Geen zip, geen extra bibliotheek.
- Naast `Partager` een knop `Préparer l'annonce Ouedkniss`. Die opent een onderblad met drie velden die elk een eigen knop `Copier` hebben: titel (gewone spaties, rechte aanhalingstekens, gewone streepjes, geen emoji, 3 tot 200 tekens, geen link), description (de leesbare tekst), prix (alleen cijfers, `4500`). Daaronder `État` en `Taille` als hint en de foto's om te downloaden. De gérante plakt alles zelf in de app of op de site van Ouedkniss.
- Foutstanden: `AbortError` (ze sloot het paneel) doet niets; `NotAllowedError` toont `Touchez encore une fois`, want de foto's staan al in het geheugen; een dubbele tik wordt tegengehouden.
- Geen gebruik van `api.ouedkniss.com`, geen scraping, nooit het wachtwoord van Ouedkniss opslaan.

Eerst beslissen of testen:

- Delen als JPEG in plaats van WebP: een route die met sharp (al een afhankelijkheid) een JPEG maakt voor het delen. Aanbevolen, omdat Meta WebP niet noemt. Niet getest.
- Op de telefoon van de gérante testen voor de bouw: WhatsApp met 1 en met 3 foto's (WebP en JPEG), Instagram, en of delen werkt vanuit de geïnstalleerde PWA. Een eerste echte advertentie op Ouedkniss met de hand, om de limiet van de beschrijving, de fotolimiet in de Android-app en de opties van `État` en `Taille` te kennen.
- Of lots per kilo op Ouedkniss een eigen categorie hebben of onder `Autre` vallen.
- Referenties: het deelpaneel van Android zelf, Vinted (een stuk delen), Leboncoin (formulier voor een advertentie), GOV.UK copy-to-clipboard-patroon.

## Ronde 13: accueil, la boutique, footer en 404 (ontwerp)

Doel: wie de site opent, weet binnen tien seconden wat BEH verkoopt, waar de winkel is en hoe je bestelt.

- Accueil met de signatuur van de gekozen richting en de twee gammes als duidelijke ingangen.
- La boutique: adres, verdieping, uren ("à confirmer" zolang ze ontbreken), een gewone link naar een routeplanner, geen ingebedde kaart.
- Footer korter, links met tikdoelen van 48 px (vandaag 17 px hoog).
- 404 met een weg terug naar de twee gammes.

## Ronde 14: clientes en chiffres (ontwerp)

Doel: de gérante ziet wie terugkomt en hoe de week loopt, in zinnen en niet alleen in getallen.

- Clientes als lijst met toestemming in woorden, zoeken, CSV-export.
- Chiffres: een statuszin boven de getallen ("Cette semaine : 2 commandes, 12 900 DA"), groot getal alleen waar het iets betekent.

## Ronde 15: AI-modelfoto's (functie en ontwerp)

Doel: van een platliggende foto van een stuk prêt-à-porter wordt een foto op een model zonder gezicht. De gérante keurt elke foto goed voor hij online gaat, de echte foto blijft altijd zichtbaar en de klant ziet een label. Niet voor loten per kilo. In deze ronde alleen het datamodel en de schermen; het draaien op jouw pc komt erna.

### Eerst beslissen (blokkeert de bouw)

- **Licentie.** De code en de gewichten van FASHN VTON 1.5 zijn Apache-2.0 (README, `pyproject.toml`, modelkaart op Hugging Face). Maar de standaardinstallatie laadt en draait altijd een derde model, de FASHN Human Parser, onder de NVIDIA Source Code License for SegFormer: "research or evaluation purposes only" (sectie 3.3). `fashn-human-parser` staat als verplichte afhankelijkheid in `pyproject.toml`, en `pipeline.py` roept hem op voor de persoons- en de kledingfoto. Bij een platliggende foto in de maskerloze stand (`garment_photo_type="flat-lay"`, `segmentation_free=True`, de standaard) wordt zijn uitvoer volgens de code weggegooid. Een kleine eigen fork zonder parser lijkt dus mogelijk. Dat is niet getest en niet juridisch nagekeken. Zonder die fork (met een test dat de uitvoer gelijk blijft en een juridisch advies) of een schriftelijke toestemming is de pijplijn zoals ze geleverd wordt niet commercieel bruikbaar. Een publieke vraag over commercieel gebruik (issue #7 op GitHub) is gesloten zonder antwoord.
- **De gérante.** `.claude/skills/beh-domain/SKILL.md` zet "AI features" bij "Do not build (ask first)". Zij moet akkoord geven.
- **Het gezicht.** Het model houdt het gezicht van de persoonsfoto. "Zonder gezicht" vraagt dus persoonsfoto's die boven de kin afgesneden zijn, met rechten: een eigen foto met een schriftelijke toestemming voor commercieel en AI-bewerkt gebruik, of stockfoto's die dat uitdrukkelijk toestaan. Of afgesneden foto's goede resultaten geven, staat nergens beschreven: eerst testen.
- **Wat het kan.** Alleen `tops`, `bottoms` en `one-pieces`; geen schoenen, tassen of accessoires. Uitvoer hoogstens 576 × 864. Een persoonsfoto van 4:5 geeft volgens de code ongeveer 576 × 720 (afgeleid, niet gedraaid): dat past in het 4:5-kader van de fiche, maar is laag om in te zoomen.
- **Jouw pc.** FASHN noemt ongeveer 8 GB VRAM. Op Windows eerst een CUDA-build van torch installeren (anders draait het stil op de processor), Python 3.11 of 3.12, NVIDIA-driver 580 of nieuwer, een RTX 20xx of nieuwer. Windows staat niet in de documentatie van FASHN: niet getest. Tijd per beeld op een gewone GPU: alleen één meting van een derde (ongeveer 47 s op een RTX 4060 Ti, met laden).
- **Wet.** Algerijnse regels over beeldrecht en over het labelen van AI-beelden: niet nagekeken. FASHN zelf vraagt geen label; wij zetten er toch een.

### Datamodel (beschreven, niet gebouwd)

- `product` krijgt een unieke sleutel op `(id, kind)`. Zo kan de database zelf afdwingen dat een AI-foto alleen bij een pièce hoort, in plaats van alleen de code.
- `ai_model_preset`: `id`, `label`, `image_path` (in `storage/`, nooit in `public/`), `rights_source` (eigen foto of stock), `rights_reference` (contract of licentienummer), `consent_document_path` (mag leeg bij stock), `active`, `created_at`. Een preset heeft geen gezicht; dat keurt Amine bij het toevoegen.
- `ai_worker`: `id`, `name` (bijvoorbeeld "PC Amine"), `token_hash` (scrypt, zoals het adminwachtwoord), `last_seen_at`, `active`. Geen IP-adressen.
- `ai_photo_job`:
  - `id`; `product_id` en `product_kind` met een samengestelde sleutel naar `product(id, kind)` en `CHECK (product_kind = 'piece')`;
  - `source_image_id` naar `product_image` (de platliggende foto), `preset_id` naar `ai_model_preset`;
  - `garment_category` (`tops`, `bottoms`, `one_pieces`), voorgesteld uit `product.category` (robe naar one-pieces, pantalon en jupe naar bottoms, chemise, pull en veste naar tops; chaussures en accessoires kunnen niet);
  - `status`: `queued`, `claimed`, `running`, `review`, `approved`, `rejected`, `failed`, `cancelled`;
  - `model_version` (bijvoorbeeld `fashn-vton-1.5` plus de commit van de fork), `params` (seed, stappen, guidance), `worker_id`, `attempts`, `error`, `result_path`;
  - `created_at`, `claimed_at`, `finished_at`, `reviewed_at`, `review_note`; index op `(status, created_at)`.
- `ai_photo_job_event`: één rij per statuswissel, zoals `order_event`. Dat is het spoor van wie wat wanneer deed.
- `product_image` krijgt `origin` (`photo` of `ai_model`, standaard `photo`) en `ai_job_id` (uniek, mag leeg), met `CHECK ((origin = 'ai_model') = (ai_job_id IS NOT NULL))`. Een AI-beeld komt pas in `product_image` op het moment van "Publier". De winkel kan dus nooit een beeld tonen dat niet goedgekeurd is, ook niet door een vergeten filter.
- Een geweigerd resultaat wordt na 30 dagen gewist; de platliggende foto blijft.

### Hoe jouw pc meewerkt

- Trekken, niet duwen: de pc maakt de verbinding, de VPS hoeft jouw pc nooit te bereiken. Een klein script vraagt om de zoveel seconden `POST /api/ai-worker/claim` met zijn token.
- De server neemt de oudste job in één atomische stap (`FOR UPDATE SKIP LOCKED`) en geeft kortlevende links naar de kledingfoto en de preset terug. Daarna `running`, `result` (het beeld, verkleind met sharp zoals elke upload) of `fail` (met de fout).
- Een job die 15 minuten niets van zich laat horen, gaat terug naar de wachtrij; na drie pogingen wordt hij `failed`.
- Er gaan alleen kledingfoto's en presets heen en weer, geen gegevens van klanten.

### Schermen

- **Dashboard, fiche van een pièce, blok "Photo sur mannequin":** de platliggende foto kiezen uit de bestaande foto's, de categorie (voorgesteld), een preset (miniaturen), één knop "Ajouter à la file". Bij schoenen, tassen en loten staat het blok er niet, of met de reden.
- **Dashboard, de wachtrij:** een lijst met status in woorden en tijd, alleen echte stappen (sectie 12): "En file depuis 14:02", "Sur le PC depuis 14:05", "À vérifier", "Refusée le 6 décembre", "Échec : le PC n'a pas répondu. Relancer". Bovenaan de stand van de pc: "PC de traitement vu il y a 2 min" of "PC hors ligne depuis hier 22:10 : les photos attendent." Geen procenten, geen draaiende glinstering.
- **Dashboard, nakijken:** de echte foto en de AI-foto naast elkaar (op de gsm onder elkaar), inzoomen, vier korte vragen ("Même couleur ?", "Même motif ?", "Même longueur ?", "Logo ou étiquette correct ?"), en drie knoppen: "Publier sur la fiche", "Refuser", "Relancer avec un autre mannequin". Na publiceren: "Publiée le 6 décembre, vérifiée par vous."
- **Winkel, fiche produit:** de echte foto blijft de eerste foto en de foto in de lijsten. De AI-foto staat erachter, met een label op het beeld en in de alt-tekst, bijvoorbeeld "Photo générée par IA à partir de la vraie photo". De Arabische tekst komt van een moedertaalspreker, niet van ons.
- **Toestanden:** geen pc gekoppeld, pc offline, wachtrij leeg, job mislukt, resultaat geweigerd. Elk met één volgende stap.

## Ronde 16: afwerking en eindmeting (techniek)

- Beweging volgens de tabel van sectie 11, met `prefers-reduced-motion`.
- Alles bij 200 % tekst, offline als stand (`public/offline.html` bestaat al).
- `test:spelling` met een lokale LanguageTool (als Java geïnstalleerd mag worden): Frans hard, Arabisch als waarschuwing.
- Nalezing door een moedertaalspreker: Frans zoals in Algerije, en Arabisch.
- Eindmeting met `measure` en Lighthouse, alle ontwerppagina's weg met een permanente doorverwijzing.

## Letters: wat ronde 0 vond

- De woff2-bestanden die Google serveert, en die `next/font/google` downloadt, hebben geen U+202F. Gemeten op 22 families (onder meer Inter, Onest, Noto Sans Arabic) en op de bestanden in `.next/static/media/` van de huidige build. De GitHub-TTF's hebben het teken wel. De huidige winkel tekent de smalle spatie in `4 500 DA` dus met een systeemletter.
- Oplossing, getest op de ontwerppagina: een eigen subset uit de TTF met fontTools, geladen met `next/font/local`, met het OFL-bestand erbij. Grootte bij gewicht 400 vergelijkbaar met die van Google (Noto Sans Arabic Latijn 10,6 KB tegen 10,5 KB).
- Geen families met een Reserved Font Name als we zelf subsetten: Mada ("Source"), Source Sans 3, IBM Plex Sans ("Plex"), en de SIL-families Harmattan, Scheherazade New, Lateef. De oorspronkelijke versie van La pesée gebruikte Mada; die is daarom vervangen door Noto Sans Arabic (één familie voor beide schriften, geen RFN).
- Op de ontwerppagina staat `adjustFontFallback: false`: de automatische fallback (Arial) kwam anders tussen de Latijnse en de Arabische familie te staan, en omdat Arial op Windows Arabisch bevat, werd het Arabische bestand nooit geladen. Dat geldt ook voor de winkel in ronde 3.

## LanguageTool

- Varianten (gecontroleerd op de API en in de broncode van 6.6): Frans `fr`, `fr-FR`, `fr-BE`, `fr-CH`, `fr-CA`; Arabisch alleen `ar`. `fr-DZ` en `ar-DZ` bestaan niet (HTTP 400).
- Frans heeft 6 984 XML-regels. Arabisch heeft er 450, de laatste Arabische regelwijziging dateert van 24 mei 2023, en Latijnse woorden zoals de merknaam worden gemarkeerd.
- Voorstel: `fr-FR` als harde fout, `ar` alleen als waarschuwing, met een witte lijst (Boutique d'Élégance Hollandaise, BEH, friperie, فريبري, DA, kg, wilaya).
- Alleen lokaal: de publieke API zegt "Do not send automated requests", en het privacybeleid van de uitbater logt inhoud en IP-adres. Lokaal vraagt Java 17 tot 21 (niet geïnstalleerd; winget biedt Temurin 21) en een zip van 262 MB. De kern is LGPL-2.1.

## Skills en tools (sectie 4 van het draaiboek)

Niets is geïnstalleerd in deze ronde. Impeccable stond al globaal.

| Skill of tool | Licentie | Voor BEH | Stand |
| --- | --- | --- | --- |
| Impeccable 4.11.1 | Apache-2.0 | design, critique, detector voor AI-fouten | al globaal; nooit inloggen (na inloggen gaan critiques en screenshots naar de server, ook van localhost, en `/admin` toont klantgegevens), telemetrie uit |
| `@google/design.md` 0.4.0 | Apache-2.0 | `DESIGN.md` vastleggen en nakijken (`lint:design`) | vraagt akkoord, devDependency; trekt zod 3 mee als geneste afhankelijkheid |
| Playwright (`@playwright/test` 1.65.2) | Apache-2.0 | screenshots, metingen, RTL-controle | vraagt akkoord, devDependency; ronde 0 leende de installatie uit een ander project |
| Lighthouse 13.7.0 | Apache-2.0 (npm) | mobiele score in ronde 1 en 16 | vraagt akkoord |
| Emil Kowalski-skills, deelset | MIT | beweging bouwen en nakijken (ronde 16) | later, vraagt akkoord |
| Modern Web Guidance | Apache-2.0 | PWA, formulieren, logische eigenschappen | lokaal 1.0.0, laatste is 1.0.3; bijwerken vraagt akkoord |
| LanguageTool lokaal | LGPL-2.1 | spelling fr-FR en ar | later, vraagt Java 21 |
| GSAP en de GSAP-skills | skills MIT, bibliotheek met de gratis licentie van Webflow | niet nodig | niet gebruiken |
| make-interfaces-feel-better | MIT | overlapt met Impeccable en sectie 11 | niet gebruiken |
| transitions-dev, transitions-polish | eigen licentie | bevatten schudden, shimmer en "thinking states", die sectie 11 verbiedt | niet gebruiken |
| no-slop | MIT | alleen Engels | niet gebruiken |

## Wat ik van jou nodig heb

1. De keuze van de richting op `/ontwerp/richtingen` (1 La pesée, 2 Vitrine, 3 Deuxième étage), eventueel met aanpassingen. Liefst ook bekeken door de gérante op haar eigen telefoon.
2. `DA` of `دج` op `/ar`. Westerse cijfers en U+202F gelden in beide gevallen.
3. Akkoord voor de installaties uit de tabel: `@playwright/test` en `@google/design.md` 0.4.0 als devDependencies, Lighthouse, en later Java 21 met LanguageTool.
4. Akkoord voor de twee wijzigingen buiten de ontwerppagina: `ontwerp` in de uitsluitingen van `src/middleware.ts`, en de route `src/app/(ontwerp)/` met haar eigen root layout.
5. Een moedertaalspreker voor het Frans zoals in Algerije en een voor het Arabisch, vooral voor de woorden voor een lot (`دفعة` kan ook "betaling" lezen) en voor `فريبري` tegenover `الشيفون`.
6. Voor de AI-foto's: een keuze voor de licentie (een fork zonder de parser met een juridisch advies, of een schriftelijke toestemming van FASHN), het akkoord van de gérante (AI staat op de lijst "ask first"), rechten op de modelfoto's zonder gezicht, en het model van je GPU.
7. Echte productfoto's van een paar stuks en een paar lots. Vooral Vitrine valt of staat ermee.
8. Er is geen git-remote: `git pull` kon niet. Waar moet de repo naartoe?
9. Docker: de client 29.9.3 staat op je pc, mijn geheugen zei "geen Docker". Of de daemon draait, heb ik niet nagekeken. Wil je Docker gebruiken (bijvoorbeeld voor LanguageTool), of blijft het zonder?
10. De twee testbestellingen in de lokale database (BEH-2026-0001 en BEH-2026-0002, met verzonnen namen): laten staan of `npm run db:reset`.
11. Later: akkoord voor een commit van ronde 0. Ik heb niets gecommit.
