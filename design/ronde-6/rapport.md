# Ronde 6: skelet van het dashboard

Stand: 7 december 2026. Comptoir gekozen en doorgevoerd in het dashboard. Niets online.

Bekijken (voor de keuze): `npm run build`, `npm run start`, dan `http://localhost:3210/ontwerp/dashboard`. Die pagina is nu weg, zie Na de keuze. Toetsen 1, 2 en 3 wisselen van versie (`?v=2` en `?v=3` werken ook op een gsm). Twee vinkjes in de donkere balk bovenaan tonen de lege lijst (`?leeg=1`) en Réglages wanneer de sleutels voor meldingen bestaan (`?meldingen=1`). Die balk hoort bij de ontwerppagina, niet bij het dashboard. De pagina heeft `noindex` en laadt geen winkeldata, geen sessie en geen persoonsgegevens: de productnamen en prijzen komen uit `src/db/seed.ts`, de levering in Alger kost 400 DA zoals in de seed, en de klanten zijn verzonnen voornamen met een initiaal, zonder telefoon en zonder straat (`src/app/(ontwerp)/ontwerp/dashboard/data.ts`).

Screenshots (productiebuild, na `document.fonts.ready`, tweede bezoek): `1-comptoir-gsm.png` (versie 1, de lijst op 360 px), `2-journee-pc.png` (versie 2 op 1280 px, de groep "À confirmer" in de zijbalk), `3-rail-reglages-gsm.png` (versie 3, Réglages in het onderblad op 360 px).

Doel uit het plan: de gérante ziet bij het openen eerst wat er te doen is, niet een uitleg over meldingen.

## Na de keuze

- Gekozen: Comptoir. De antwoorden van Amine: in het rondje de eerste letter van de gebruikersnaam waarmee ze inlogt; de zin in Réglages blijft zo; `domCheck` wordt strenger; `cart-link.tsx` en de ongebruikte sleutels `common.nav.*` mogen weg; de groepen van Journée worden in ronde 8 de filters van de bestellingen.
- Wat er is doorgevoerd is het skelet: de navigatie, Réglages en het kader van elk scherm. De bestellingen zelf (kaarten, filters, detail) blijven zoals ze waren; die zijn ronde 8, zoals dit rapport voor de keuze zei. Lijst en detail naast elkaar op de pc komen dus ook in ronde 8 (dat staat ook zo in het plan bij ronde 8).
- `src/components/admin/admin-nav.tsx`: de tabbalk op de gsm en de zijbalk van 256 px vanaf 1024 px, uit dezelfde lijst. Gevuld icoon en vet label voor de gekozen sectie, kolommen zo breed als hun woord, het aantal bestellingen "En attente" in een badge in Vert sapin en in de naam van de link ("Commandes, 2 en attente"). `nav-icons.tsx`: de iconen uit de ontwerppagina. `initial.tsx`: het rondje met de initiaal en de link naar Réglages.
- `src/app/(admin)/admin/layout.tsx`: geen kop meer (die had de naam, "Voir la boutique" en "Se déconnecter"). Het aantal "En attente" komt uit één telling (`countPending` in `src/lib/admin/orders.ts`); zonder database is er geen badge in plaats van een kapot scherm. `src/lib/admin/order-actions.ts` vernieuwt na een statuswissel nu ook de layout, zodat de badge meeloopt.
- `src/components/admin/ui.tsx`: `AdminPage` zet op de vier hoofdschermen haar initiaal rechtsboven (alleen op de gsm), laat een lange titel afbreken, en zet vanaf 1024 px de kolom tegen de zijbalk in plaats van in het midden.
- Nieuw scherm `/admin/reglages`: Notifications de nouvelle commande, Application, Boutique, Compte. De meldingen (`src/components/pwa/push-notifications.tsx`) zijn een gewone sectie geworden; zonder sleutels staat de rustige zin al in de eerste HTML, en de server schrijft één regel in de log met het commando (`logMissingVapidOnce` in `src/lib/push/config.ts`). Installeren (`src/components/pwa/install-app.tsx`, was `install-hint.tsx`) toont de knop alleen als de browser hem echt kan aanbieden, de stappen voor iPhone achter "Sur iPhone et iPad" (open op een iPhone), en niets meer om weg te klikken: er wordt niets op het toestel bewaard.
- Ook zonder `AUTH_SECRET`, `ADMIN_USERNAME` of `ADMIN_PASSWORD_HASH` staat er geen commando meer op het scherm: "L'administration n'est pas encore prête." en één regel in de log (`src/lib/admin/auth.ts`). Dezelfde regel uit het plan: geen tekst voor een ontwikkelaar op haar scherm.
- `DESIGN.md`: de tokens `sidebar`, `sidebar-item-selected` en `initial`, en een stuk "Skelet van het dashboard (ronde 6, Comptoir)" bij Components. `lint:design` is groen.
- `/ontwerp/dashboard` is weg, met een permanente doorverwijzing naar `/` (gemeten: 308 naar `/`). De uitzondering voor `dialog.sheet` in `src/app/(ontwerp)/ontwerp/ontwerp.css` is teruggedraaid.
- Verwijderd op vraag van Amine: `src/components/cart/cart-link.tsx` en `common.nav.home`, `common.nav.pretAPorter` en `common.nav.boutique` in `fr.json` en `ar.json`. Ook weg omdat ze niet meer gebruikt worden: `admin.pwa.install.title` en `admin.pwa.install.dismiss` ("Plus tard").
- `scripts/gates/lib/browser.ts`: `domCheck` vergelijkt de breedte van de pagina nu met de breedte van het toestel, niet meer met `window.innerWidth`. `measure` meldt erbij hoe breed het scherm was. `/admin/reglages` staat bij de schermen van `measure`, `shots` en `verify:header`.

### De punten die voor het doorvoeren bleven staan

- Twee `h1` vanaf 1024 px: hoort bij lijst en detail naast elkaar, dus bij ronde 8. Nu heeft elk scherm één `h1`.
- De kleur achter het blad, de easings en de duren van het onderblad: het onderblad was versie 3, dat is niet gekozen. Niets in `DESIGN.md`.
- `when()` en een datum die voor "à" mag breken: hoort bij het detail van een bestelling, ronde 8. Gemeten op het echte dashboard: de afhaaltermijn in een geopende kaart ("À retirer au plus tard le mardi 8 décembre 2026 à 18:00") is bij 200 % tekst 485 px breed in een kolom van 232 px. Dezelfde `formatDateTime` staat op de bevestiging in de winkel (ronde 11). Het is een keuze over de formatter (vaste spaties in datums, CLAUDE.md), dus niet stilletjes in deze ronde.
- De ontwerpbalk van 40 px: weg met de ontwerppagina.

### Metingen na het doorvoeren

- `npm run gates`: groen (alle negen). `npm run build`: groen.
- `npm run measure` met het strengere `domCheck` en het testaccount voor het dashboard: 9 fouten, gelijk aan de vorige basis. Het strengere `domCheck` vindt op 360 en 390 px geen enkele pagina die opzij scrollt, dus er komen geen fouten bij: de nieuwe basis is 9. Het zijn een taak boven 50 ms op elk van de 8 geladen pagina's en CLS 0,0049 op het panier. Geen tikdoel onder 48 px, ook niet op `/admin/reglages`.
- `npm run verify:header`: 68 fouten, zoals na ronde 5, allemaal in de winkel op 360 px met 200 % tekst (accueil, ronde 13; Prêt-à-porter fr en ar en Friperie ar, ronde 7). Het dashboard, met Réglages: 0.
- Eigen controle op het echte dashboard (7 schermen op 360 px, 360 px met 200 % tekst, 390 px en 1280 px, 28 schermen): 0 tikdoelen onder 48 px, de gekozen tab klopt op elk scherm (Produits ook op "Nouvelle pièce" en "Nouveau lot", geen tab op Réglages), tablabels hooguit twee regels en niets afgesneden, het rondje op de vier hoofdschermen op de gsm, Réglages onderaan de zijbalk op de pc, 0 fouten in de console.
- Blijft over, bij 200 % tekst op 360 px: drie schermen worden breder dan het toestel door hun inhoud, niet door het skelet. Commandes 390 px (de afhaaltermijn, het totaal en de knoppen Appeler en WhatsApp in een kaart; ronde 8), Clientes 377 px (de cijfers in een kaart; ronde 14), Produits 549 px (de zoekknop en de rijen; ronde 10). Met de tabbalk verborgen blijft de breedte gelijk; met de inhoud verborgen is het 360 px.
- Niet gedaan in deze stap: Lighthouse op het dashboard, Réglages met echte sleutels voor meldingen (de testomgeving heeft er geen, dus alleen de stand "nog niet klaar" is in de browser gezien), de badge na een statuswissel (dat verandert de lokale database), een test op een echte gsm.

### Nieuwe teksten bij het doorvoeren

Alleen Frans: het dashboard bestaat niet in het Arabisch. De sleutels staan ook in `ar.json`, in het Frans, zoals de andere sleutels van `admin`. Geen nieuwe Arabische tekst.

| Sleutel | fr |
| --- | --- |
| `admin.nav.settings`, `admin.settings.title` | Réglages |
| `admin.nav.ordersPending` | Commandes, 2 en attente |
| `admin.settings.application`, `.shop`, `.account` | Application, Boutique, Compte |
| `admin.push.intro` | Recevez une alerte sur cet appareil dès qu'une commande arrive. Elle montre le numéro et le total, jamais le nom ni le téléphone de la cliente. ("cet appareil" in plaats van "ce téléphone" uit de ontwerppagina, omdat Réglages ook op de pc staat.) |
| `admin.push.notConfigured` | Les notifications ne sont pas encore prêtes pour la boutique. La personne qui gère le site doit d'abord les préparer. Vos commandes restent visibles ici. |
| `admin.pwa.install.body` | Installée, la boutique s'ouvre comme une application, sans la barre du navigateur. |
| `admin.login.notConfigured` | L'administration n'est pas encore prête. La personne qui gère le site doit d'abord la préparer. |

## Voor de keuze

## Vandaag

Het dashboard opent op het vak "Notifications de nouvelle commande", met tekst voor een ontwikkelaar (`npm run push:keys`, `.env.local`), boven de bestellingen. Op de pc is het een gsm-kolom in het midden (`design/ronde-0/dashboard-1-commandes-gsm.png`, `dashboard-3-pc.png`). De tabbalk onderaan heeft labels van 11,2 px (`text-[0.7rem]`) en een `backdrop-blur`.

## Referenties

Bekeken in Chromium via Playwright, zonder in te loggen en zonder cookies te aanvaarden. Alleen techniek, geen beeld of code overgenomen.

- Linear (linear.app, linear.app/docs): een zijbalk van ongeveer 240 px met de naam van de werkruimte bovenaan als menu voor account en instellingen, de inbox met een aantal, en de lijst met het detail ernaast. Genomen: zijbalk met aantallen, lijst en detail naast elkaar. Niet genomen: het donkere thema en de rijen van één regel, die bij 200 % tekst niet werken.
- Shopify-app (shopify.com/mobile en de App Store-pagina): een bestelling opent op het nummer met twee statuslabels, dan het contact als twee even grote knoppen, dan het adres. Het startscherm heeft de winkelnaam, een bel en een rondje met initialen rechtsboven, en een tegel "7 Orders to fulfill". Genomen: de twee contactknoppen, het rondje met de initiaal, en in versie 2 het aantal dat nog iets vraagt. help.shopify.com toonde een controle tegen automatische browsers, shopify.com/app gaf een 404.
- NHS App (nhs.uk, "Help with your profile in the NHS App"): het profiel bevat persoonlijke gegevens, gezondheidskeuzes en de instellingen (inloggen, meldingen, afmelden). De instellingen staan achter het profiel, niet op het startscherm. Genomen: Réglages achter haar initiaal, als lijst van stukken met een kop.
- Material 3, list-detail (m3.material.io): op een smal scherm één paneel, vanaf 840 dp twee; een terugknop alleen bij één paneel, een gekozen rij alleen bij twee; een lege plek met uitleg als er niets gekozen is. Alle vier genomen. De zijbalk van versie 3 is de navigation rail van dezelfde site.
- Apple HIG, Sidebars: een zijbalk vraagt veel ruimte, op een klein scherm is een tabbalk beter, niet meer dan twee niveaus, korte labels. Genomen: tabbalk op de gsm, zijbalk pas vanaf 1024 px, in versie 2 twee niveaus.

## De drie versies

Gemeen: op de gsm een tabbalk onderaan met Commandes, Clientes, Produits en Chiffres, gevuld icoon en vet label voor de gekozen tab, het aantal bestellingen "En attente" in een groene badge (nooit rood). Rechtsboven op elk hoofdscherm een rondje met haar initiaal: dat opent Réglages. Vanaf 1024 px verdwijnt de tabbalk en staan lijst en detail naast elkaar; de panelen scrollen apart, de pagina niet. Geen tekst voor een ontwikkelaar: ontbreken de sleutels voor meldingen, dan zegt Réglages in één rustige zin dat de meldingen nog niet klaar zijn en dat de bestellingen zichtbaar blijven. De bestelling zelf (rijen, detail, statussen) is ronde 8; hier staat ze er alleen om het skelet te kunnen beoordelen.

1. Comptoir: lijst "À traiter" met een `<select>` om te filteren. Vanaf 1024 px een zijbalk van 256 px zoals Linear, met Réglages onderaan naast haar initiaal. Réglages is een eigen scherm.
2. Journée: Commandes opent op "À faire": vier rijen in de volgorde van het werk (À confirmer, À préparer, À remettre en boutique, En livraison), elk met wat ze moet doen en een groot aantal, plus "Toutes les commandes". Een tik opent die groep. Vanaf 1024 px staan de vier groepen in de zijbalk onder Commandes (twee niveaus). Réglages is een eigen scherm.
3. Rail: als 1 op de gsm, maar Réglages opent in een onderblad (`<dialog>`), dat sluit met Fermer, Esc en de terugknop van Android. Vanaf 1024 px een smalle rail van 112 px zoals Material 3, met de initiaal bovenaan, zodat lijst en detail meer plaats krijgen; Réglages schuift dan van rechts in.

## Metingen

Op een productiebuild, poort 3210.

- Impeccable 4.11.1 (`detect`, niet ingelogd, `DO_NOT_TRACK=1`): 0 bevindingen op elke versie bij 390 en bij 1280 px. Ter controle gaf dezelfde opdracht op een opzettelijk slechte testpagina wel bevindingen.
- Impeccable na de laatste wijzigingen opnieuw bij 390 px: 0 bevindingen op elke versie. Bij 1280 px niet opnieuw gedraaid.
- Lighthouse mobiel, per versie: prestaties 100, toegankelijkheid 100, LCP 0,9 s, TBT 50 tot 80 ms, CLS 0.
- Laden met de CPU 4x vertraagd en 1,6 Mbit/s: 162 KB (letters 17 KB, script 129 KB), FCP 692 tot 776 ms, CLS 0, langste taak 197 tot 262 ms (de hydratatie; dezelfde bekende fout als op de winkel).
- Het onderblad van versie 3: overgangen (`transition` met `@starting-style`), geen keyframes en geen timers. Openen 320 ms ease-out, sluiten 220 ms, op `transform` en `opacity`; Esc tijdens het openen keert het blad om vanaf waar het is. Met minder beweging alleen vervagen, 150 ms, `transform` blijft `none`, ook in het paneel vanaf 1024 px. Nagekeken op 360 en 1280 px, met en zonder minder beweging: Esc, twee keer snel op Fermer, sluiten tijdens het openen en de terugknop sluiten het blad, de focus gaat terug naar het rondje, en er blijft geen extra stap in de geschiedenis staan.
- Het onderblad de eerste keer openen met de CPU 4x vertraagd: 46 tot 50 frames in 900 ms, langste frame 83 tot 133 ms (drie metingen), 2 of 3 frames boven 20 ms, CLS 0. Dat is boven de grens van 50 ms. Oorzaak gemeten: `showModal()` zelf duurt de eerste keer 46 tot 75 ms (stijl en layout van de inhoud van het blad, die tot dan verborgen was), React ervoor 12 tot 20 ms. Zonder de overgangen blijft het even lang (54 tot 62 ms), dus de beweging is het niet. De tweede keer duurt `showModal()` 8 tot 11 ms. Niet opgelost: telt alleen als versie 3 gekozen wordt.
- `verify:header` op de drie versies (360, 390 en 360 px met 200 % tekst): 0 fouten.
- Eigen controle op 54 schermen (drie versies, zes schermen, op 360 px, 360 px met 200 % tekst en 1280 px): 0 tikdoelen onder 48 px (de ontwerpbalk niet meegeteld), geen horizontale scroll, tablabels hooguit twee regels, niets afgesneden. Fouten in de console: 0.
- Niet gedaan: een test op een echte gsm, vegen om het onderblad te sluiten (niet gebouwd), offline als stand.

## Het echte dashboard: verify:header

- `verify:header` op het dashboard: 0 fouten (was 21). De terugval voor `scroll-padding-bottom` uit ronde 5 deed het meeste. Nu zijn ook de onderste balk (`data-bar="bottom"` in `src/components/admin/admin-nav.tsx`) en `ScrollInsets` in `src/app/(admin)/admin/layout.tsx` erbij, zodat de ruimte de echte hoogte van de balk volgt, ook bij grotere tekst.
- `verify:header` op de hele site, met het dashboard: 68 fouten, allemaal in de winkel op 360 px met 200 % tekst (accueil, ronde 13; catalogus, ronde 7), zoals na ronde 5. De zes schermen van het dashboard: 0.
- `measure`: 9 fouten, zoals na ronde 5. `npm run gates`: alles groen. `npm run build`: geslaagd.

## Nagekeken door een tweede lezer

Een aparte agent las de code van de ontwerppagina zonder mijn oordeel. Opgelost:

- Het onderblad schoof vanaf 1024 px ook met minder beweging (volgorde in de CSS), kon bij twee keer sluiten twee stappen terug in de geschiedenis gaan, liet bij een wissel van versie een stap en een timer achter, en sprong bij sluiten tijdens het openen. Herschreven: het `close`-event van de `<dialog>` is de enige uitgang, met overgangen in plaats van keyframes, en het blok voor minder beweging staat als laatste.
- `aria-current` op het rondje van versie 3, dat een blad opent en geen pagina: nu `aria-haspopup="dialog"`.
- De lege plek op de pc in versie 2 zei "Choisissez une commande" terwijl er nog geen groep gekozen was.
- Na "Voir toutes les commandes" ging de focus verloren: nu naar de kop.
- De termijn voor het afhalen werd op de pagina zelf berekend (48 uur): nu met `pickupDeadline` uit `src/lib/checkout/pricing.ts`, zoals in de winkel.
- De status "Livrée" ontbrak: een bestelling met levering in Bab Ezzouar is erbij, ook in de filter en in Chiffres.

Aanvaard, voor het doorvoeren:

- Vanaf 1024 px staan er twee `h1` op het scherm (lijst en detail), omdat elk paneel op de gsm een eigen scherm is. Bij het doorvoeren: één `h1` per scherm op de pc, het detail met een `h2`.
- De kleur achter het blad (Encre 45 %), de easings en de duren staan nog niet in `DESIGN.md`, en het blad gebruikt Chaux waar `DESIGN.md` Chaux ombrée zegt voor bladen. Dat gaat in `DESIGN.md` of wordt rechtgezet bij de keuze.
- `when()` op de ontwerppagina zet datum en uur samen buiten `src/lib/dates.ts` (zie hieronder). Voorstel: een variant van `formatDateTime` in `dates.ts` die voor "à" mag breken.
- De ontwerpbalk bovenaan heeft knoppen van 40 px. Die hoort niet bij het dashboard.

## Gevonden tijdens het meten, voor later

- `domCheck` in `scripts/gates/lib/browser.ts` (de horizontale scroll in `measure`) vergelijkt `scrollWidth` met de breedte van het venster. Wordt een pagina breder dan 360 px, dan maakt Chrome op een gsm het venster zelf breder (hier 394 tot 564 px bij 200 % tekst), en ziet de controle niets. `measure` kan dus groen zijn op een pagina die opzij scrollt. Mijn controle vergelijkt daarom met 360 px. De poort aanpassen maakt hem strenger en kan het aantal fouten laten stijgen: een vraag voor jou.
- `formatDateTime` (`src/lib/dates.ts`) zet overal een vaste spatie, ook voor "à". Bij 200 % tekst op 360 px is "lundi 7 décembre 2026 à 13:42" breder dan het scherm. De ontwerppagina schrijft daarom de datum en dan " à 13:42" met een gewone spatie. Het echte dashboard en de bevestiging in de winkel gebruiken `formatDateTime`; daar niet gemeten.
- Vier even brede tabs op 360 px geven "Commandes" bij 200 % tekst drie regels. Tabs zo breed als hun woord geven twee; dat staat nu op de ontwerppagina.

## Nieuwe teksten

Alleen op de ontwerppagina, alleen in het Frans (het dashboard bestaat niet in het Arabisch). Bestaande teksten uit `admin.*` in `fr.json` zijn hergebruikt: Commandes, Clientes, Produits, Chiffres, de statussen, de knoppen per status, Appeler, WhatsApp, "Installer l'application", "Voir la boutique", "Se déconnecter", "Notifications de nouvelle commande", de uitleg voor iPhone.

| Waar | fr |
| --- | --- |
| Rondje met de initiaal | Réglages |
| Meldingen, sleutels ontbreken | Les notifications ne sont pas encore prêtes pour la boutique. La personne qui gère le site doit d'abord les préparer. Vos commandes restent visibles ici. |
| Meldingen, sleutels klaar | Recevez une alerte sur ce téléphone dès qu'une commande arrive. Elle montre le numéro et le total, jamais le nom ni le téléphone de la cliente. |
| Installeren | Installée, la boutique s'ouvre comme une application, sans la barre du navigateur. |
| Koppen in Réglages | Application, Boutique, Compte |
| Filter | Afficher, À traiter |
| Versie 2 | À faire, À confirmer, À préparer, À remettre en boutique, En livraison, Toutes les commandes, en per groep: Appelez la cliente, puis confirmez. / Préparez le colis ou le sac. / La cliente passe la chercher. / Marquez livrée à la réception. |
| Versie 2, boven de groepen | 5 commandes demandent une action. / Rien à faire pour le moment. |
| Lege lijst | Aucune commande à traiter. Les nouvelles commandes arrivent ici dès qu'une cliente commande sur le site. Knop: Voir toutes les commandes |
| Detail zonder keuze (pc) | Choisissez une commande dans la liste pour voir le détail. / Versie 2: Choisissez un groupe pour voir ses commandes. |
| Chiffres | Commandes dans la liste, À traiter, Montant des commandes retirées ou livrées |
| Detail | Reçue le …, Annuler la commande, Livraison à domicile, wilaya d'Alger |
| Onderblad | Fermer |

## Oordeel naast de referenties

- Comptoir haalt het doel: bij het openen staat de lijst "À traiter" met de twee bestellingen "En attente" bovenaan, en niets over meldingen. Op de pc lijkt het het meest op Linear, maar licht en met grotere rijen. Zwak: de keuze in de `<select>` kost op de gsm een stuk van het eerste scherm.
- Journée zegt het meest in tien seconden: "À confirmer 2" met de zin wat ze moet doen, zoals de tegel "Orders to fulfill" van Shopify. Zwak: één tik extra voor ze een bestelling ziet, en vier groepen die ze moet leren. Wat er in de groepen komt, hangt af van ronde 8.
- Rail geeft op de pc de lijst en het detail de meeste ruimte, en Réglages blijft een blad boven het werk, zoals de NHS App en Shopify het profiel openen. Zwak: het onderblad sluit niet met vegen, en op de gsm verschilt het van de andere versies alleen in Réglages.
- Mijn voorstel: Comptoir. Réglages als eigen scherm, niet als blad: dat werkt eenvoudiger met de terugknop van Android en bij 200 % tekst. De groepen van Journée passen beter als filter in de lijst van ronde 8 dan als apart startscherm.

## Wat de bouwer nodig heeft

1. Welke versie, of welke mengeling.
2. De letter in het rondje. Ik heb "G" gezet. Voorstel: de eerste letter van de gebruikersnaam waarmee ze inlogt, of haar voornaam als je die wil geven.
3. De zin in Réglages wanneer de sleutels ontbreken ("La personne qui gère le site doit d'abord les préparer."): goed zo, of liever jouw naam erin?
4. Mag `domCheck` strenger worden (vergelijken met de breedte van het toestel)? Dat kan nieuwe fouten in `measure` tonen.
5. Mogen `src/components/cart/cart-link.tsx` en de ongebruikte sleutels `common.nav.pretAPorter`, `common.nav.boutique` en `common.nav.home` weg (vraag uit ronde 5)?
