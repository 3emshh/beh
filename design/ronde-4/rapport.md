# Ronde 4: knoppen, velden, keuzes en tikdoelen

Stand: 6 december 2026. Ontwerpronde, versie 1 (Registre) gekozen en doorgevoerd.

## Na de keuze

- Gekozen: Registre, volledig, ook de keuzerondjes voor retrait of livraison. De reden van Amine: met de rondjes ziet de klant de voorwaarden van beide keuzes voor ze kiest, en in het Arabisch lopen de labels van een segmentknop op 360 px over twee regels.
- Niets vooraf gekozen bij retrait of livraison. Retrait staat eerst en begint met "Gratuit". Geen vaste balk onderaan in formulieren.
- Alle bouwstenen komen uit één bestand: `src/components/ui/controls.tsx` (knoppen, draaier, velden, fouten, keuzerijen, keuzetegels) en `src/components/ui/use-busy-action.ts` (eerst de draaier, dan de actie). De regels staan in `DESIGN.md`, Components.
- `--spacing-tap` is 48 px (`src/app/globals.css`), `spacing.tap` in `DESIGN.md` ook; `tap-target` is weg.
- Doorgevoerd in de winkel: de kassa, het panier, de keuze van maat en kleur op een fiche, het zoeken naar een bestelling, de filters van de lijst, de knoppen op de bevestiging, La boutique, de 404 en de lege toestanden. In het dashboard: inloggen, de bestellingen (status, annuleren met reden), de klanten (zoeken, filters, toestemming, export), de producten (zoeken, filters, op of uit verkoop, beide formulieren, foto's, maten en kleuren) en de meldingen.
- Velden worden gekeurd bij het verlaten: de telefoon in de kassa, de prijs en het gewicht in de productformulieren (`src/components/admin/products/checks.ts`, een kopie van de regels in `product-actions.ts`, die de regel blijven). Een leeg veld pas bij het versturen.
- Een knop die werkt krijgt `aria-disabled` en een draaier, nooit `disabled`. De maat- en kleurknop van een fiche zegt nu wat er ontbreekt ("Choisissez votre taille.") in plaats van grijs te staan.
- De footerlinks en "Voir la boutique" in de kop van het dashboard zijn 48 px hoog gemaakt, zodat `measure` op geen enkel scherm nog een klein tikdoel vindt. Hun vorm hoort bij ronde 5.
- `/ontwerp/bouwstenen` is weg, met een permanente doorverwijzing naar `/` (`next.config.ts`).
- `scripts/gates/lib/browser.ts`: een visueel verborgen radio of vinkje telt nu met de maat van zijn label (anders zag `measure` die rijen niet), en elk klein tikdoel krijgt een zone (header, nav, footer of main).
- `scripts/gates/contrast.ts`: twee paren erbij, de rand van een keuzeteken (Encre op Chaux, 15,45:1) en de rand van de foutmelding bij het inloggen (Rouge op Rouge pâle, 5,72:1).
- Weg uit `fr.json` en `ar.json` omdat ze niet meer gebruikt worden: `checkout.requiredHint` (er zijn geen sterretjes meer) en `checkout.fulfillment.delivery.badge`.
- `.claude/skills/beh-domain/SKILL.md` zegt nog "pickup preselected" bij de kassa. Niet aangepast, want de skills blijven ongemoeid zonder opdracht.

### Metingen na het doorvoeren

- `npm run gates`: groen. `npm run build`: groen.
- `npm run measure` met een tijdelijk testaccount voor het dashboard (een willekeurig wachtwoord in een bestand buiten de repo, de echte gegevens in `.env.local` zijn niet gelezen): tikdoelen onder 48 px op 0 van de 64 schermen (was 64 van 64), geen horizontale scroll. Rood blijven de bekende fouten: een taak boven 50 ms op alle 8 geladen pagina's (176 tot 228 ms, de hydratatie) en CLS 0,0025 op het panier. Samen 9 fouten, was 73.
- Toestanden die `measure` niet bereikt, gemeten met een eigen Playwright-script op 360 px in fr en ar: een fiche met de fout voor de maat, een gevuld panier, de kassa gevuld, met vier fouten na een lege verzending, met de telefoonfout bij het verlaten en met 200 % tekst, het dashboard met het annuleren open en de fout voor de reden, een nieuw lot met de fout voor de prijs en met 200 % tekst. Overal 0 tikdoelen onder 48 px en geen horizontale scroll. De focus gaat na een lege verzending naar de foutsamenvatting; na een tik op "Ajouter au panier" zonder maat naar de eerste maat. Fouten in de console: 0.
- Niet gedaan in deze stap: Lighthouse en `shots`.
- Gezien op de screenshots: de vaste kop bedekt een stuk van de pagina wanneer de focus naar een veld onder de kop springt. Dat is de controle "kop onder de vaste menubalk" van ronde 5.

### Nieuwe teksten bij het doorvoeren

Naast de teksten uit de tabel hieronder, die nu in `fr.json` en `ar.json` staan. De Arabische teksten moeten nagelezen worden door een moedertaalspreker voor ze online gaan.

| Sleutel | fr | ar |
| --- | --- | --- |
| `common.errorPrefix` | Erreur : | خطأ: |
| `checkout.errors.missingFulfillment` | Choisissez le retrait en boutique ou la livraison à domicile. | اختاروا الاستلام من المحل أو التوصيل إلى البيت. |
| `checkout.errors.missingFirstName` | Indiquez votre prénom. | اكتبوا اسمكم. |
| `checkout.errors.missingLastName` | Indiquez votre nom. | اكتبوا لقبكم. |
| `checkout.errors.missingPhone` | Indiquez votre numéro de téléphone. | اكتبوا رقم هاتفكم. |
| `product.errors.chooseSize` | Choisissez votre taille. | اختاروا المقاس. |
| `product.errors.chooseColor` | Choisissez votre couleur. | اختاروا اللون. |

"Continuer mes achats" en "Vider le panier" van de ontwerppagina stonden al in `cart.continueShopping` en `cart.clear`; de site gebruikt die bestaande teksten in beide talen. De fout voor het gewicht van de ontwerppagina is niet in de site gekomen: het dashboard gebruikt de bestaande fouten voor prijs en gewicht.

## Voor de keuze

De rest van dit rapport beschrijft de stand voor de keuze.

Bekijken was: `npm run build`, `npm run start`, dan `http://localhost:3210/ontwerp/bouwstenen` (nu een doorverwijzing).

## Referenties

Studie van de techniek, geen beeld of code overgenomen.

- GOV.UK Design System: het label boven het veld, de hulptekst onder het label, de fout tussen hulptekst en veld met een verborgen "Error:" en een rand van 2 px; geen keuze vooraf aangevinkt. Wat we leren: de volgorde label, hulp, fout, veld leest zonder te zoeken, ook met een schermlezer.
- Vinted (mobiel web): filters in een onderblad met rijen en één knop onderaan om de resultaten te tonen. Wat we leren: één duidelijke actie onderaan het scherm. Chips heb ik bij Vinted op het mobiele web niet gezien; de chips in versie 2 zijn mijn eigen vertaling.
- Things 3: rijen gescheiden door haarlijnen, een rond merkteken per rij, geen kaders. Wat we leren: rust komt uit lijnen en witruimte, niet uit vakjes. De openbare pagina toonde weinig detail; meer dan dat heb ik niet gezien.

## De drie versies

Alle drie tonen hetzelfde: de keuze tussen retrait en livraison, het telefoonveld, het vinkje voor nieuwsberichten en de hoofdknop van `commander`; de maatkeuze op een fiche (Robe midi fleurie, S, M en L uit de seed); een stuk dashboard (bestelling BEH-2026-0008 met Confirmer en Annuler, het gewicht van een lot, het vinkje "En vente"); de drie soorten knoppen.

1. Registre (naar GOV.UK). Ronde keuzerondjes en een vierkant vinkje van 32 px, de fout tussen hulptekst en veld, een veld met een rand van 2 px, maten als vierkante tegels. Tweede knop met een rand van 2 px, stille knop onderlijnd. Scherm: `1-registre-fr.png`.
2. Comptoir (naar Vinted). Een segmentknop voor retrait of livraison met de uitleg van de gekozen optie eronder, gevulde velden, de fout onder het veld, het vinkje in een kader met het vakje aan het einde, een vaste balk onderaan met de hoofdknop, chips met een vinkje voor de maten. Knoppen als pil. Scherm: `2-comptoir-ar.png`.
3. Lignes (naar Things 3). Rijen met haarlijnen en een vinkje aan het einde van de gekozen rij, velden met alleen een lijn eronder, maten in één rij gescheiden door haarlijnen. Tweede knop op `chaux-ombree`. Scherm: `3-lignes-fr.png`.

De drie schermen tonen elk een gekozen optie, het foute nummer "0661 23 45 6" met zijn fout en maat M gekozen.

## Gedeelde regels in alle versies

- Elk tikdoel minstens 48 × 48 px. Hoogtes staan in `min-h` in rem, zodat ze meegroeien bij 200 % tekst. De hele rij van een keuze is het tikdoel (vandaag 20 px hoog in `commander`).
- De echte elementen van de browser: `<input type="radio">` en `<input type="checkbox">` in een `<label>`, met de input visueel verborgen. De focusring staat op de rij en volgt haar vorm.
- Knoppen uit één component, hoofdknop, tweede knop en stille knop, in 48 en 56. Een knop die bezig is krijgt `aria-busy` en `aria-disabled`, nooit `disabled`, en blijft dus focusbaar. De draaier staat eerst op het scherm (twee frames), dan start de actie.
- Het indrukken animeert alleen `transform`; kleuren wisselen zonder overgang. Met `prefers-reduced-motion` beweegt er niets en draait de draaier niet.
- Velden: keuren bij het verlaten; een leeg veld pas bij het versturen. Bij het versturen gaat de focus naar de eerste fout. Elke fout heeft een teken, een woord en een verborgen "Erreur :" (U+00A0 voor de dubbele punt).
- Het dashboardstuk staat altijd in het Frans en links naar rechts.

## Metingen

Op een productiebuild, poort 3210.

- Detector van Impeccable 0.1.31, niet ingelogd (`whoami`: "Not signed in"), `DO_NOT_TRACK=1`, alleen seed-data:
  - 390 × 844, fr en ar, met en zonder de projectconfiguratie: 0 bevindingen voor elke versie;
  - 1280 × 800: versie 1 heeft 0 bevindingen, versie 2 en 3 elk 1 advies ("straggler", een los woord op de laatste regel van de hulptekst bij het telefoonveld);
  - ter controle `/fr`: 3 bevindingen (straggler, kicker-above-heading), dus de detector werkt op deze pagina's;
  - de detector bekijkt alleen de begintoestand van de pagina, niet de toestand met fouten of een gekozen optie.
- Tikdoelen kleiner dan 48 px: 0, in alle zes combinaties (drie versies, twee talen). Horizontaal scrollen: geen.
- 200 % tekst: geen horizontaal scrollen, niets afgesneden, in alle zes combinaties.
- Toetsenbord: elke focusstop toont een ring, in dezelfde volgorde in de drie versies.
- Fouten in de console: 0.
- Laden met de CPU 4x vertraagd en 1,6 Mbit/s: 142 KB per versie; FCP 724, 704 en 716 ms; CLS 0; langste taak 188, 171 en 181 ms. Die langste taak is de hydratatie, zoals op de winkel.
- Contrast: elke kleurcombinatie staat al in `npm run contrast`, behalve `encre` op `filet` bij hover. Dat paar meet de poort niet.
- `npm run gates`: groen.

## Niet gedaan

- Geen nakijken van de beweging en geen onafhankelijke review (stap 4 van het draaiboek).
- Geen Lighthouse op de ontwerppagina.
- De detector zag de toestanden met fouten niet (zie hierboven).
- `--spacing-tap` in `globals.css` staat nog op 44 px. Het wordt 48 px wanneer de gekozen versie wordt doorgevoerd, eerst in `DESIGN.md`.

## Andere wijzigingen

- `src/app/(ontwerp)/ontwerp/ontwerp.css`: alle regels staan nu in `@layer base`. Zonder laag won elke regel daar van de Tailwind-klassen, en de tekst van de hoofdknop was onzichtbaar. De pagina's van ronde 0 tot 3 zijn weg, dus dit raakt niets anders.
- `src/app/(ontwerp)/ontwerp/bouwstenen/`: `page.tsx` leest de echte teksten uit `messages/fr.json` en `messages/ar.json` op de server, zonder next-intl. `bouwstenen.css` laadt `globals.css` voor de tokens, alleen op deze pagina.

## Nieuwe teksten

Staan alleen op de ontwerppagina. De Arabische teksten moeten nagelezen worden door een moedertaalspreker voor ze online gaan.

| Sleutel | fr | ar |
| --- | --- | --- |
| Lege telefoon | Indiquez votre numéro de téléphone. | اكتبوا رقم هاتفكم. |
| Geen leveringswijze | Choisissez le retrait en boutique ou la livraison à domicile. | اختاروا الاستلام من المحل أو التوصيل إلى البيت. |
| Verborgen voorvoegsel | Erreur : | خطأ: |
| Geen maat | Choisissez votre taille. | اختاروا المقاس. |
| Tweede knop | Continuer mes achats | متابعة التسوق |
| Stille knop | Vider le panier | إفراغ السلة |
| Gewicht van een lot (alleen fr) | Indiquez le poids en kilos, un nombre entier entre 1 et 50. | |

## Oordeel naast de referenties

- Registre volgt GOV.UK het dichtst en is het duidelijkst bij een fout: de fout staat boven het veld en je ziet hem voor je verder typt. Het is ook het meest "formulier" en het minst winkel; de tegels voor de maten passen er goed bij.
- Comptoir is het snelst voor de klant: één tik voor retrait of livraison, de knop altijd in beeld. Het risico is de vaste balk: op een kleine telefoon met het toetsenbord open kan hij een veld bedekken. Dat heb ik niet getest op een echte Android.
- Lignes is het rustigst en past het best bij de stille huisstijl van Sapin. Velden met alleen een lijn zijn minder duidelijk als veld voor wie weinig met formulieren werkt; GOV.UK raadt een volledige rand aan.
- Mijn voorstel: Registre voor de velden en de fouten, met de segmentknop van Comptoir voor retrait of livraison. Lignes als stijl voor lijsten in het dashboard, niet voor formulieren.

## Wat Amine moet beslissen

1. Welke versie, of welke mengeling.
2. Retrait vooraf gekozen of niet. De echte `commander` kiest vandaag retrait vooraf (`src/components/checkout/checkout-form.tsx:138`). GOV.UK raadt af om iets vooraf te kiezen; de ontwerppagina doet dat ook niet, en heeft daarom een extra fout.
3. Bij Comptoir: de vaste balk houden, wetende dat hij een veld kan bedekken als het toetsenbord open staat.
