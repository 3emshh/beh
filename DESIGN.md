---
version: alpha
name: BEH, Deuxième étage
description: Huisstijl van de winkel en het dashboard van Boutique d'Élégance Hollandaise, richting 3 uit ronde 0, afstemming Sapin, vastgelegd in ronde 3; bouwstenen Registre uit ronde 4.
colors:
  primary: "#19604e"
  chaux: "#f3f8f8"
  chaux-ombree: "#e0eaea"
  filet: "#d0dcdc"
  ligne: "#667878"
  encre: "#10221d"
  pierre: "#455b54"
  feuille: "#19604e"
  feuille-fonce: "#054839"
  feuille-pale: "#d2f0e5"
  mimosa: "#f4c947"
  mimosa-rand: "#7a5a00"
  bleu-fait: "#23588a"
  bleu-pale: "#d9eafc"
  rouge: "#b0261c"
  rouge-pale: "#fde9e6"
typography:
  label-sm:
    fontFamily: Noto Kufi Arabic
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.38
  body-sm:
    fontFamily: Noto Kufi Arabic
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.43
  body-md:
    fontFamily: Noto Kufi Arabic
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-md-ar:
    fontFamily: Noto Kufi Arabic
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.75
  body-lg:
    fontFamily: Noto Kufi Arabic
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.56
  headline-sm:
    fontFamily: Noto Kufi Arabic
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.4
  headline-md:
    fontFamily: Noto Kufi Arabic
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.33
  headline-lg:
    fontFamily: Noto Kufi Arabic
    fontSize: 30px
    fontWeight: 700
    lineHeight: 1.2
  headline-xl:
    fontFamily: Noto Kufi Arabic
    fontSize: 36px
    fontWeight: 700
    lineHeight: 1.11
  price:
    fontFamily: Noto Kufi Arabic
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.5
    fontFeature: '"tnum"'
rounded:
  label: 4px
  tile: 6px
  control: 8px
  card: 12px
  ticket: 16px
  sheet: 24px
  full: 9999px
spacing:
  base: 4px
  page-x: 16px
  tap: 48px
components:
  button-primary:
    backgroundColor: "{colors.feuille}"
    textColor: "{colors.chaux}"
    rounded: "{rounded.control}"
    height: 48px
  button-primary-large:
    backgroundColor: "{colors.feuille}"
    textColor: "{colors.chaux}"
    rounded: "{rounded.control}"
    height: 56px
  button-primary-active:
    backgroundColor: "{colors.feuille-fonce}"
    textColor: "{colors.chaux}"
  button-busy:
    backgroundColor: "{colors.pierre}"
    textColor: "{colors.chaux}"
    rounded: "{rounded.control}"
    height: 48px
  button-secondary:
    backgroundColor: "{colors.chaux}"
    textColor: "{colors.encre}"
    rounded: "{rounded.control}"
    height: 48px
  button-quiet:
    backgroundColor: "{colors.chaux}"
    textColor: "{colors.feuille}"
    height: 48px
  field:
    backgroundColor: "{colors.chaux}"
    textColor: "{colors.encre}"
    rounded: "{rounded.control}"
    height: 48px
  field-error:
    backgroundColor: "{colors.chaux}"
    textColor: "{colors.rouge}"
    rounded: "{rounded.control}"
  choice-mark:
    backgroundColor: "{colors.chaux}"
    textColor: "{colors.encre}"
    size: 32px
  choice-mark-chosen:
    backgroundColor: "{colors.feuille}"
    textColor: "{colors.chaux}"
    size: 32px
  choice-tile:
    backgroundColor: "{colors.chaux}"
    textColor: "{colors.encre}"
    rounded: "{rounded.control}"
    size: 48px
  choice-tile-chosen:
    backgroundColor: "{colors.feuille}"
    textColor: "{colors.chaux}"
    rounded: "{rounded.control}"
    size: 48px
  option-chosen:
    backgroundColor: "{colors.feuille-pale}"
    textColor: "{colors.encre}"
  panel:
    backgroundColor: "{colors.chaux-ombree}"
    textColor: "{colors.encre}"
    rounded: "{rounded.card}"
  tab-unselected:
    backgroundColor: "{colors.chaux}"
    textColor: "{colors.pierre}"
  tab-selected:
    backgroundColor: "{colors.chaux}"
    textColor: "{colors.encre}"
  tab-bar:
    backgroundColor: "{colors.chaux}"
    textColor: "{colors.pierre}"
    height: 64px
  sidebar:
    backgroundColor: "{colors.chaux}"
    textColor: "{colors.encre}"
    width: 256px
  sidebar-item-selected:
    backgroundColor: "{colors.chaux-ombree}"
    textColor: "{colors.encre}"
    rounded: "{rounded.control}"
    height: 48px
  initial:
    backgroundColor: "{colors.chaux-ombree}"
    textColor: "{colors.encre}"
    rounded: "{rounded.full}"
    size: 40px
  divider:
    backgroundColor: "{colors.filet}"
    height: 1px
  control-edge:
    backgroundColor: "{colors.ligne}"
    width: 1px
  floor-tile-edge:
    backgroundColor: "{colors.mimosa-rand}"
    width: 1.5px
  floor-tile:
    backgroundColor: "{colors.mimosa}"
    textColor: "{colors.encre}"
    rounded: "{rounded.tile}"
    size: 24px
  floor-tile-large:
    backgroundColor: "{colors.mimosa}"
    textColor: "{colors.encre}"
    rounded: "{rounded.control}"
    size: 40px
  status-waiting:
    backgroundColor: "{colors.encre}"
    textColor: "{colors.chaux}"
    rounded: "{rounded.full}"
  status-done:
    backgroundColor: "{colors.bleu-pale}"
    textColor: "{colors.bleu-fait}"
    rounded: "{rounded.full}"
---

# BEH: Deuxième étage

Dit bestand is de bron voor kleuren, letters, rondingen en maten van de winkel en het dashboard. De tokens in `src/app/globals.css` volgen het. Een nieuwe waarde komt eerst hier, dan in de CSS. `npm run lint:design` controleert dit bestand, `npm run contrast` meet de paren uit `globals.css`.

## Overview

BEH is de winkel van één vrouw op de tweede verdieping van een winkelcentrum in Bab Ezzouar. Afhalen in de winkel is gratis en de standaard, dus veel klanten komen langs. Vertrouwen komt van de plek: de site zegt waar de winkel is voor ze verkoopt.

- Publiek: klanten op een goedkope Android met mobiele data; de gérante op haar telefoon en haar pc.
- Toon: rustig, gewoon, dichtbij. Niets leest als luxe: geen zwart-goud, geen glans, geen Engelse techwoorden.
- De lat: scherper, sneller en betrouwbaarder. Niet flitsender.
- Eén signatuur: de verdiepingstegel, een mimosa vierkant met het cijfer 2. De rest van de interface blijft stil.

## Colors

Het palet is gemaakt in OKLCH en staat als hex in de tokens, omdat de contrastpoort hex leest. Grond en tekst dragen een zweem van het merkgroen: de grond trekt naar grijsblauw (tint 197), het groen naar dennengroen (tint 172). Grote vlakken blijven laag in verzadiging, de enige felle kleur is de tegel.

| Naam | Token | Hex | OKLCH | Rol |
| --- | --- | --- | --- | --- |
| Chaux | `chaux` | #f3f8f8 | 0.975 0.005 197 | Grond van elke pagina, tekst op een groene knop. |
| Chaux ombrée | `chaux-ombree` | #e0eaea | 0.930 0.011 197 | Vlakken: kaders, onderbladen, de gekozen tab. |
| Filet | `filet` | #d0dcdc | 0.885 0.013 197 | Haarlijnen, scheidingen, lege plek voor een foto. Versiering, geen contrasteis. |
| Ligne | `ligne` | #667878 | 0.558 0.021 197 | Rand van een veld, een keuze of een tweede knop (3:1). |
| Encre | `encre` | #10221d | 0.234 0.026 174 | Alle tekst en prijzen, het cijfer op de tegel, de status "En attente". |
| Pierre | `pierre` | #455b54 | 0.451 0.029 173 | Tweede tekst, hints, niet-gekozen tabs. |
| Vert sapin | `feuille` | #19604e | 0.441 0.075 172 | De ene actiekleur: hoofdknop, link, gekozen keuze, focusring. Nooit een status. |
| Sapin foncé | `feuille-fonce` | #054839 | 0.359 0.067 172 | Hoofdknop ingedrukt of onder de muis. |
| Sapin pâle | `feuille-pale` | #d2f0e5 | 0.930 0.035 171 | Grond van een gekozen optie, met een rand in Vert sapin. |
| Mimosa | `mimosa` | #f4c947 | 0.851 0.150 90 | Alleen de verdiepingstegel. |
| Mimosa rand | `mimosa-rand` | #7a5a00 | 0.488 0.100 84 | Rand van de tegel (1,5 px). |
| Bleu fait | `bleu-fait` | #23588a | 0.450 0.099 250 | Status klaar ("Retirée", "Livrée") op Bleu pâle, met een vinkje. Groen is al van het merk. |
| Bleu pâle | `bleu-pale` | #d9eafc | 0.930 0.030 250 | Grond van de status klaar. |
| Rouge | `rouge` | #b0261c | 0.496 0.176 29 | Alleen een fout in een formulier: tekst, rand van het veld. |
| Rouge pâle | `rouge-pale` | #fde9e6 | 0.949 0.022 28 | Grond van een veld met een fout en van de foutsamenvatting. |

`primary` in de tokens is Vert sapin, voor gereedschap dat die naam verwacht. De tokens heten nog `feuille`, zoals in ronde 0: zo bleven de klassen in de code gelijk toen ronde 3 voor de afstemming Sapin koos (koeler en minder verzadigd dan het bladgroen van ronde 0, verder van het groen van de vlag).

Gemeten paren (WCAG 2, uit `npm run contrast`):

| Paar | Verhouding | Eis |
| --- | --- | --- |
| Encre op Chaux | 15,45:1 | 4,5:1 |
| Pierre op Chaux ombrée | 5,95:1 | 4,5:1 |
| Pierre op Filet | 5,20:1 | 4,5:1 |
| Chaux op Vert sapin | 6,94:1 | 4,5:1 |
| Vert sapin op Chaux ombrée | 6,06:1 | 4,5:1 |
| Rouge op Chaux ombrée | 5,45:1 | 4,5:1 |
| Encre op Mimosa | 10,48:1 | 4,5:1 |
| Bleu fait op Bleu pâle | 6,04:1 | 4,5:1 |
| Ligne op Chaux ombrée | 3,79:1 | 3:1 |
| Mimosa rand op Chaux | 5,96:1 | 3:1 |

Regels:

- Kleur is nooit de enige drager. Een status heeft altijd een woord, en een icoon waar het past.
- Status en categorie zijn apart, en Vert sapin is geen status.
- Een melding die opvalt (bijvoorbeeld de iPhone-uitleg bij het installeren) krijgt een rand in Encre, geen kleur.
- Geen puur wit of zwart: Chaux en Encre zijn de uitersten.

## Typography

Eén familie voor beide schriften: Noto Kufi Arabic (SIL OFL 1.1, geen Reserved Font Name). Het Latijn lijkt op Noto Sans met ruimere spatiëring; het Arabisch is een geometrische Kufi met een vlakke basislijn. Zo hebben `4 500 DA` en `10 kg` op `/fr` en `/ar` dezelfde cijfers.

- Bestanden: eigen subsets uit de TTF van github.com/google/fonts, gemaakt met `scripts/fonts/subset.py`, in `src/fonts/`. De bestanden van Google zelf hebben geen U+202F.
- Latijn: 17 344 bytes, met U+202F, U+00A0 en U+2212. Op elke pagina.
- Arabisch: 29 824 bytes, het Arabische blok en de verbindingstekens. Alleen op `/ar`. De cijfers komen uit het Latijnse bestand.
- Gewichten: één variabel bestand van 400 tot 700. In gebruik: 400 tekst, 500 labels, 600 kleine koppen, 700 koppen en prijzen.
- `display: optional` en geen automatische fallback-maten: de tekst springt nooit (CLS 0). Bij een eerste bezoek op een trage lijn kan de systeemletter blijven staan; vanaf de volgende pagina staat het bestand in de cache.
- Geen van beide bestanden wordt vooraf geladen (`preload: false` in `src/fonts/index.ts`). Op een trage lijn staat bij het eerste bezoek dus de systeemletter, en vanaf de tweede pagina Noto Kufi Arabic uit de cache. Met `display: optional` verspringt er niets.
- Waarom: een build op Windows laadt de letters nooit vooraf door een fout in Next (vercel/next.js#102771), een build op Linux wel. Met `preload: false` gedragen beide zich gelijk. Gemeten op 6 december 2026 met een build die wel vooraf laadde: het eerste beeld kwam op alle acht gemeten pagina's 56 tot 184 ms later (`design/ronde-3/vervolg.md`).
- Arabisch krijgt regelhoogte 1,75.
- De cijfers zijn standaard even breed (572 eenheden), dus bedragen en datums onder elkaar staan recht zonder extra instelling.
- Tekst is nooit kleiner dan 13 px (`label-sm`, Tailwind `text-xs`).

## Layout

- Gsm eerst, 360 px als smalste breedte. Marge links en rechts 16 px.
- Ruimte in stappen van 4 px (Tailwind).
- Tikdoelen: minstens 48 × 48 px (`spacing.tap`, utility `tap`, of `min-h-12 min-w-12`). Hoogtes zijn minimumhoogtes in rem, zodat ze meegroeien bij 200 % tekst. Bij een keuze is de hele rij het tikdoel.
- Lijsten in plaats van kaarten. Een kaart alleen voor een echt apart ding: het bonnetje op de bevestiging.

## Elevation & Depth

Zo goed als geen schaduw. Diepte komt van vlakken: Chaux als grond, Chaux ombrée voor een kader of onderblad, een haarlijn in Filet als scheiding. Geen blur, geen glas, geen gloed.

## Shapes

Een schaal, geen ronding voor alles. Binnenste ronding is de buitenste min de rand.

| Token | Maat | Gebruik |
| --- | --- | --- |
| `label` | 4 px | gewichtlabel van een lot |
| `tile` | 6 px | verdiepingstegel van 24 px |
| `control` | 8 px | knoppen, velden, keuzetegels, de tegel van 40 px |
| `card` | 12 px | foto's, lijstgroepen, kaders |
| `ticket` | 16 px | het bonnetje op de bevestiging |
| `sheet` | 24 px | bovenhoeken van een onderblad |
| `full` | pil | statussen, het keuzerondje |

In ronde 3 is `card` van 20 naar 12 px gegaan. In ronde 4 zijn knoppen, velden en chips van pil of 12 px naar `control` gegaan; het vinkje heeft `tile` (6 px), en de knoppen binnen de teller hebben `tile`, want binnenste ronding is 8 px min de rand van 2 px.

## Components

De verdiepingstegel (`floor-tile`): een vierkant in Mimosa met een rand van 1,5 px in Mimosa rand en het cijfer 2 in Encre, vet. 24 px in een rij, 40 px in het winkelblok. Het cijfer is tekst, geen beeld, dus een verhuis is één teken. De tegel staat altijd naast woorden over de echte winkel:

- het winkelblok op Accueil ("2e étage", het winkelcentrum, de stad);
- de keuze "Retrait en boutique" in de kassa;
- de afhaaltermijn op de bevestiging;
- stap 2 van de routebeschrijving op La boutique;
- "Retrait" in de bestellingen van het dashboard.

Nooit in de kop, de zijbalk of het PWA-icoon. De tegel komt pas op de site met de ronde van dat scherm (8, 11 en 13); in ronde 3 staat hij alleen op `/ontwerp/huisstijl`.

Andere bouwstenen in de tokens: de gekozen optie, het kader, de niet-gekozen tab, de haarlijn, en twee statussen ("En attente" in Encre, klaar in Bleu fait). `control-edge` en `floor-tile-edge` beschrijven een rand als een lijn van 1 en 1,5 px, omdat het formaat geen randkleur kent.

### Knoppen, velden en keuzes (ronde 4, Registre)

Gekozen in ronde 4, naar de techniek van het GOV.UK Design System. De code staat in één bestand, `src/components/ui/controls.tsx`; geen scherm tekent zijn eigen knop of veld.

- Drie knoppen, allemaal 48 px hoog en met `control`:
  - de hoofdknop in Vert sapin met tekst in Chaux, één per scherm; 56 px voor de laatste stap van een scherm (Confirmer ma commande, Enregistrer);
  - de tweede knop in Chaux met een rand van 2 px in Ligne;
  - de stille knop: tekst in Vert sapin, onderlijnd met een lijn van 2 px.
- Een knop die werkt toont eerst een draaier met het woord ("Envoi en cours…"), dan pas start de actie. Hij krijgt `aria-disabled`, nooit `disabled`, en blijft dus focusbaar; een tweede tik doet niets. Een hoofdknop die bezig is wordt Pierre.
- Een veld leest van boven naar onder: label (16 px, 600), hulptekst (16 px, Pierre), fout, veld. Het veld heeft een rand van 2 px in Ligne, 18 px tekst en `control`. Geen sterretje: wat facultatief is, zegt dat zelf.
- Een fout staat bij het veld, tussen hulptekst en veld: een icoon, een verborgen "Erreur :" voor de schermlezer, en een zin in Rouge die zegt wat er moet gebeuren. De rand van het veld wordt Rouge, de grond blijft Chaux. Een veld wordt gekeurd bij het verlaten; een leeg veld pas bij het versturen. In de kassa gaat de focus na een mislukte verzending naar de foutsamenvatting bovenaan; in de productformulieren schuift het eerste veld met een fout in beeld.
- Keuzerondjes en vinkjes zijn de echte inputs van de browser, verborgen. Ernaast staat een teken van 32 px met een rand van 2 px in Encre: een rondje met een stip in Vert sapin, of een vierkant met `tile` dat Vert sapin wordt met een vinkje in Chaux. De hele rij met label en uitleg is het tikdoel, en de focusring ligt rond die rij.
- Een keuze met korte waarden (een maat, een kleur, 3, 5 of 10 kg, een filter) is een tegel van minstens 48 × 48 px met een rand van 2 px in Ligne. Gekozen: Vert sapin met tekst in Chaux. Niet beschikbaar: gestippelde rand, doorgestreept, op Chaux ombrée.
- Retrait of livraison staat als twee rijen met hun voorwaarden, zodat de klant beide ziet voor ze kiest. Niets is vooraf gekozen; retrait staat eerst en begint met "Gratuit".
- Geen vaste balk onderaan in een formulier: hij kan een veld bedekken als het toetsenbord open staat.
- Alleen het indrukken beweegt: `scale(0.98)` in 100 ms, uit bij `prefers-reduced-motion`. Kleuren wisselen zonder overgang.

### Navigatie van de winkel (ronde 5, Onglets)

Gekozen in ronde 5, naar de navigation bar van Material 3. De code staat in `src/components/nav/` (`tab-bar.tsx`, `icons.tsx`, `nav-section.tsx`, `scroll-insets.tsx`).

- Op de gsm een tabbalk onderaan (`tab-bar`, minstens 64 px hoog plus de veilige zone van het toestel), op Chaux met een haarlijn in Filet erboven. Vier tabs: Friperie, Neuf, Panier, Boutique. Elke tab is een icoon van 24 px met een label van 13 px eronder, altijd zichtbaar.
- De gekozen tab (`tab-selected`): gevuld icoon, label vet in Encre, `aria-current="page"`. Niet gekozen (`tab-unselected`): lijnicoon, label in Pierre. Op Accueil is geen tab gekozen; BEH in de kop leidt naar Accueil. Een fiche hoort bij Friperie of Neuf volgens het soort product.
- De tablabels zijn korter dan de paginatitels ("Neuf" voor Prêt-à-porter, "Boutique" voor La boutique). Bij 200 % tekst neemt een label hooguit twee regels; het woord wordt afgebroken, nooit afgesneden.
- De mand toont het aantal stuks in een badge in Vert sapin met tekst in Chaux, nooit rood. Het aantal staat ook in de naam van de link ("Panier, 2 articles").
- Geen tabbalk op `commander` (geen vaste balk in een formulier).
- De kop is niet sticky: BEH en de taalwissel als woord in de andere taal ("العربية" / "Français"). Vanaf 768 px staan de vier tabs in de kop en verdwijnt de tabbalk.
- `scroll-padding` volgt de echte hoogte van de balken plus 8 px (`ScrollInsets`); `npm run verify:header` bewaakt dat geen kop en geen focus onder een balk valt.

### Skelet van het dashboard (ronde 6, Comptoir)

Gekozen in ronde 6, naar de zijbalk van Linear, de contactknoppen van de Shopify-app en de instellingen achter het profiel in de NHS App. De code staat in `src/components/admin/` (`admin-nav.tsx`, `nav-icons.tsx`, `initial.tsx`, `ui.tsx`) en in `src/app/(admin)/admin/layout.tsx`.

- Op de gsm een tabbalk onderaan zoals in de winkel (`tab-bar`): Commandes, Clientes, Produits, Chiffres. Gekozen tab met gevuld icoon en een vet label in Encre, de andere in Pierre. Elke kolom is zo breed als zijn woord, zodat "Commandes" bij 200 % tekst op twee regels blijft. Geen kop boven de schermen.
- Het aantal bestellingen "En attente" staat in een badge in Vert sapin op Commandes, nooit rood, en in de naam van de link ("Commandes, 2 en attente").
- Rechtsboven op de vier hoofdschermen haar initiaal in een rondje (`initial`, 40 px in een tikdoel van 48 px): de eerste letter van de gebruikersnaam waarmee ze inlogt. Het rondje opent Réglages, een eigen scherm (`/admin/reglages`): meldingen, de app installeren, de winkel, afmelden. Op Réglages is geen tab gekozen.
- Vanaf 1024 px een zijbalk van 256 px (`sidebar`) in plaats van de tabbalk: de naam van het dashboard, de vier secties met hun icoon, het aantal op Commandes, en onderaan Réglages naast haar initiaal. De gekozen rij krijgt Chaux ombrée (`sidebar-item-selected`). De zijbalk blijft staan, de pagina scrollt.
- Geen tekst voor een ontwikkelaar op haar scherm. Ontbreken de sleutels voor meldingen, dan zegt Réglages in één zin dat de meldingen nog niet klaar zijn; het commando staat in de log van de server.
- Lijst en detail naast elkaar op de pc horen bij de bestellingen zelf, ronde 8.

## Do's and Don'ts

- Doe: één hoofdknop per scherm, in Vert sapin.
- Doe: Rouge alleen voor een fout in een veld, met een woord dat zegt wat er gebeurde.
- Doe: de tegel alleen naast woorden over de winkel.
- Niet: Mimosa voor iets anders dan de tegel.
- Niet: crème met terracotta, paars-blauw verloop, tekst in verloop, gloed, glas op de inhoud.
- Niet: labels in hoofdletters boven een kop, monoletters voor labels, kaarten in kaarten, een gekleurde zijrand, een icoon in een gekleurd rondje.
- Niet: oriëntalistische clichés (bogen, lantaarns, zellige, kalligrafie).
- Niet: een externe fontserver.
