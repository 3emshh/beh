# BEH: werkregels

Boutique d'Élégance Hollandaise: een winkel (fr, en ar van rechts naar links) en een dashboard (alleen fr) voor een friperie en prêt-à-porter in Bab Ezzouar. Next.js 15, Tailwind 4, PostgreSQL via Drizzle, next-intl, Auth.js, PWA.

Deze regels gelden voor elke sessie in deze repo. Ze volgen sjabloon 1 uit sectie 14 van het designdraaiboek, aangepast aan BEH. Bij een tegenspraak gaat dit bestand voor op het draaiboek.

- Designdraaiboek: `docs/belvi-designdraaiboek.md`. Sectienummers in dit bestand volgen de volgorde van de `##`-koppen daarin (2 De werkwijze, 7 Prestatie, 8 Taal, 9 Anti-AI, 10 Apps, 11 Beweging, 12 AI-schermen, 13 Kleur, bedragen en datums, 14 Promptsjablonen).
- Bedrijfsregels: `.claude/skills/beh-domain/SKILL.md`. Algerije (telefoon, wilaya's, levering, wetten): `.claude/skills/dz-ecommerce/SKILL.md`. Laat `.claude/skills/` ongemoeid zonder opdracht.
- Plan in rondes en stand van zaken: `design/ronde-0/plan.md`. Audit van ronde 0: `design/ronde-0/audit.md`.

## Publiek en niveau

- Klanten lezen op een goedkope Android met mobiele data. De gérante gebruikt het dashboard op haar telefoon en op haar pc.
- De lat is een Apple Design Award, vertaald naar het web. Voor BEH betekent een hoger niveau: scherper, sneller en betrouwbaarder. Niet flitsender.
- Lijkt iets op een template of op "een nette AI-site", dan opnieuw.
- Kijk naar de taak: vindt iemand binnen tien seconden wat ze moet weten of doen? Mooi alleen is geen bewijs.

## Werkwijze (sectie 2)

- Eén onderdeel per ronde. Nooit de hele site in één keer.
- Per ronde: 4 à 6 referenties bestuderen (techniek, nooit beeld of code kopiëren), twee à drie echt verschillende versies achter een keuzeschakelaar (toetsen 1 tot 3) op `/ontwerp/<onderdeel>` met noindex, nakijken, meten, STOP.
- Bij de STOP: hooguit drie screenshots, de cijfers, een eerlijk oordeel naast de referenties, en wat de bouwer nodig heeft. Er gaat niets online.
- Na de keuze: doorvoeren uit één component, nieuwe tokens eerst in `DESIGN.md`, de ontwerppagina weg met een permanente doorverwijzing, alle poorten groen.
- Techniekrondes (formatter, poorten, datamodel) hebben geen versies, wel een STOP.
- `/ontwerp/*` heeft een eigen root layout in `src/app/(ontwerp)/` en valt buiten de next-intl-middleware. Het laadt geen winkeldata, geen sessie en geen persoonsgegevens.

## Design

- Alle kleuren, letters, maten, rondingen en schaduwen komen uit `DESIGN.md` en de tokens in `src/app/globals.css`. Een nieuwe waarde eerst in `DESIGN.md`. Sinds ronde 3 staat daar richting 3, Deuxième étage, afstemming Sapin; de letters zijn de eigen subsets in `src/fonts/` (`scripts/fonts/subset.py`).
- Beslis vóór je laat genereren: 4 à 6 kleuren met een naam, twee letterrollen (Latijn en Arabisch), een layoutidee en één signatuur. Eén signatuur, de rest stil.
- Anti-AI (sectie 9): geen crème met terracotta, geen paars-blauw verloop, geen tekst in verloop, geen gloed, geen glas op de inhoud, geen puur #000 of #FFF, geen accentwoord in een kop, geen labels in hoofdletters boven elke kop, geen monoletters voor labels, geen kaarten in kaarten, geen gekleurde zijrand, geen icoon in een gekleurd rondje, geen pijl achter elke link, geen metaregels met middenpunten, geen nummers zonder echte volgorde, geen emoji als icoon, geen vonkje als AI-teken zonder woord.
- Een rondingenschaal, geen ronding voor alles. Binnenste ronding = buitenste ronding min de rand.
- Kleur (sectie 13): grote vlakken laag in verzadiging, felle kleur in kleine doses. Neutralen met een tint van het merk. Rood alleen voor een fout in een formulier. Status en categorie apart. Kleur is nooit de enige drager: altijd een icoon en een woord erbij. Geen zwart-goud, geen glans en geen Engelse techwoorden: dat leest bij dit publiek als "duur" of "niet voor mij".
- Contrast gemeten in WCAG: 4,5:1 voor tekst, 3:1 voor grote tekst, iconen en randen. Maak het palet in OKLCH, meet elk echt paar.
- Letters: dekken Latijn en Arabisch en bevatten U+202F. Controleer dat in het fontbestand dat de browser echt krijgt, niet in de TTF en niet uit het geheugen. De bestanden die Google serveert (en die `next/font/google` downloadt) hebben geen U+202F, ook niet voor Inter, Onest of Noto Sans Arabic: gemeten in ronde 0 op de build in `.next/static/media/`. Daarom: een eigen subset uit de TTF van github.com/google/fonts (fontTools), in de repo, geladen met `next/font/local`, met het licentiebestand erbij. Geen fonts met een Reserved Font Name (Source, Plex, de SIL-fonts) als we zelf subsetten. Nooit een externe fontserver tijdens het gebruik. Arabisch krijgt meer regelhoogte.
- Echte inhoud in elke schets: echte productnamen uit de seed, lange namen, fr en ar. Nooit lorem ipsum.
- Componenten alleen met MIT-licentie of gelijkaardig, overgenomen als code en op onze tokens. React Bits en Aceternity niet. Geen beelden of code van andere sites kopiëren.

## Native skelet als PWA (sectie 10, vertaald naar het web)

- De Expo-stapel geldt niet: dit is een Next.js-PWA. Het principe wel: eerst het platform, dan het merk.
- Gebruik de echte elementen van de browser: `<select>`, `<dialog>`, `<details>`, `<input type="radio">`, `<input type="checkbox">`, `inputmode`, `autocomplete`. Teken niets na wat de browser al kan.
- Een onderste tabbalk met 3 tot 5 tabs, korte labels altijd zichtbaar, een gevuld icoon voor de gekozen tab, geen rode badge. Acties horen niet in de tabbalk.
- Lijsten in plaats van kaarten. Een kaart alleen voor een echt apart ding.
- Onderbladen voor keuzes met 2 tot 4 opties en voor filters; één tegelijk; sluiten met vegen, Esc en de terugknop van Android.
- Tikdoelen minstens 48 × 48 px. Eén hoofdknop per scherm.
- Alles bruikbaar bij 200 % tekst. Tekst nooit kleiner dan 13 px.
- Op de pc mag het dashboard een zijbalk krijgen in plaats van de tabbalk.
- Elk scherm heeft leeg, laden, fout en klaar, elk met één volgende stap. Offline is een stand: wat lokaal staat werkt verder.
- Instellingen en meldingen van het dashboard horen niet boven de bestellingen. Tekst voor ontwikkelaars (commando's, `.env.local`) hoort nooit op het scherm van de gérante.

## Beweging en prestatie (secties 7 en 11)

- Gsm: geen video, geen WebGL, geen blur op inhoud, geen grote vervaagde schaduwen, geen eindeloze animaties, geen parallax.
- Animeer alleen `transform`, `opacity` en `filter`. Geen `transition: all`.
- Duur volgens sectie 11: reactie op een tik 100 tot 160 ms, kleine wissel 150 tot 250 ms, openen 300 tot 400 ms, onderblad hoogstens 450 ms, vertrekken ongeveer 70 % van binnenkomen. Ease-out bij binnenkomen. Altijd onderbreekbaar.
- `prefers-reduced-motion`: alleen vervagen, 150 tot 200 ms, niets verschuift.
- Meet elke ronde met de CPU 4x vertraagd en een trage verbinding: Lighthouse mobiel prestaties minstens 90, toegankelijkheid 100, CLS 0, geen beeld boven 50 ms. Gewicht per pagina en per lettertype noteren.
- Bij een hapering: eerst een trace en de oorzaak, nooit de meting aanpassen.
- Toegankelijkheid: alles met het toetsenbord, een zichtbare focusring die de vorm volgt, focus naar de nieuwe kop na een paginawissel of verzending, `aria-hidden` op versiering.

## Taal (sectie 8, aangepast)

- Frans zoals een Algerijnse klant het leest, en Arabisch van rechts naar links. De Belgische regels gelden niet: geen septante of nonante, geen GSM-regel, geen LanguageTool fr-BE.
- Korte zinnen, geen hype, geen anglicismen. Vouvoiement in het Frans.
- Geen verzonnen cijfers, termijnen, klanten of resultaten. Wat ontbreekt staat in `src/lib/shop-info.ts` als `À_COMPLÉTER` en verschijnt online als "à confirmer", nooit als verzonnen waarde.
- Een knop zegt wat er gebeurt, en de bevestiging gebruikt hetzelfde woord. Een fout zegt wat er gebeurde, wat veilig blijft en wat je nu kan doen. Geen "Oups", geen "Une erreur est survenue". Een leeg scherm heeft een volgende stap.
- Geen em-dashes, geen drietallen, geen "non seulement … mais aussi", geen emoji in de interface.
- Nieuwe Arabische tekst nooit zonder nalezing door een moedertaalspreker online. Markeer nieuwe ar-strings in het rapport van de ronde.
- Spellingcontrole met een lokale LanguageTool: `fr-FR` voor het Frans (er bestaat geen `fr-DZ`; `fr-BE` niet gebruiken) als harde fout, en `ar` voor het Arabisch (er bestaat geen `ar-DZ`) alleen als waarschuwing: de Arabische regels zijn beperkt en markeren Latijnse woorden zoals de merknaam. Witte lijst: Boutique d'Élégance Hollandaise, BEH, friperie, فريبري, DA, kg, wilaya.

## Bedragen en datums (sectie 13, aangepast)

- In de database gehele centimes. Op het scherm hele dinars, zonder ",00": `4 500 DA`, met een smalle vaste spatie (U+202F) tussen de duizendtallen en een vaste spatie (U+00A0) voor `DA`. Dat geldt voor de winkel, het dashboard en de pushmeldingen.
- Op `/ar` Westerse cijfers (0-9), bedragen en nummers in `<bdi>`.
- Eén formatter in code (`src/lib/money.ts` voor bedragen, `src/lib/dates.ts` voor datums), niet in de vertaalbestanden. Hij geeft de tekst en de delen terug en hangt niet af van de ICU-versie van de browser. Het muntteken staat in `CURRENCY_SYMBOL`, één constante per taal. `npm run test:money` bewaakt dat geen bedrag of datum een gewone spatie bevat en dat niets in `src/` anders formatteert.
- Tabelcijfers voor bedragen en datums die onder elkaar staan.
- Ook datums krijgen een vaste spatie. Termijnen worden in code berekend (Africa/Algiers), nooit door een AI, en schuiven nooit naar later.

## AI-foto's (sectie 12, later)

- Een platliggende foto van een stuk wordt een foto op een model zonder gezicht, gemaakt op de eigen pc van Amine met FASHN VTON 1.5. Geen CatVTON of IDM-VTON: die mogen niet commercieel gebruikt worden.
- De gérante keurt elke AI-foto goed voor hij online gaat. De echte foto blijft altijd zichtbaar. Een AI-foto krijgt een zichtbaar label voor de klant. Niet voor loten per kilo.
- Alleen echte stappen tonen (in de wachtrij, bezig op de pc, klaar om na te kijken, mislukt), geen nep-wachten, geen procenten, geen glinstering.

## Privacy en hosting

- Hosting later op een Algerijnse VPS met een `.com.dz`-domein. Geen Cloudflare, geen OpenNext, geen Vercel-functies.
- Geen externe dienst die persoonsgegevens ontvangt: geen analytics van derden, geen Sentry, geen externe fonts, geen ingebedde kaart.
- De service worker bewaart alleen de allow-list in `public/sw.js`. Niets met een sessie of een persoon komt in de cache.

## Lokaal werken

- Poort 3210 (`npm run dev`, `npm run start`). Stop nooit een proces dat je niet zelf startte: kijk eerst wie een poort gebruikt.
- Database: `npm run db:local` (embedded PostgreSQL in `.pgdata/`). Is poort 5432 bezet, zet dan `DATABASE_URL` met een andere poort in de omgeving van het commando zelf, niet in `.env.local`.
- Screenshots pas na `document.fonts.ready`, bij een tweede bezoek, op een productiebuild (de dev-badge van Next staat anders in beeld), in `design/ronde-N/`.

## Skills en tools (één taak per skill)

| Taak | Skill of tool | Stand |
| --- | --- | --- |
| Bedrijfsregels, Algerije | `beh-domain`, `dz-ecommerce` (in de repo) | in gebruik |
| Design, critique, detector voor AI-fouten | Impeccable (globaal, Apache-2.0) | in gebruik, telemetrie uit, nooit inloggen |
| Tokens vastleggen en nakijken | `DESIGN.md` met `@google/design.md` 0.4.0 (Apache-2.0) | na akkoord |
| Screenshots, metingen, RTL-controle | Playwright (Apache-2.0) | na akkoord |
| Beweging bouwen en nakijken | Emil Kowalski-skills, deelset (MIT) | later, na akkoord |
| Webplatform (PWA, formulieren, logische eigenschappen) | Modern Web Guidance, lokale gidsen (Apache-2.0) | na akkoord |
| Spelling | LanguageTool lokaal (LGPL-2.1), fr-FR en ar | later, vraagt Java 17 tot 21 |

- Impeccable uploadt na het inloggen critiques en screenshots, ook van localhost. Op `/admin` staan namen en telefoonnummers van klanten. Dus: nooit inloggen, telemetrie uit (`DO_NOT_TRACK=1`), en critiques alleen op seed-data.
- Niet gebruiken voor BEH, omdat ze overlappen of in strijd zijn met sectie 11: GSAP en de GSAP-skills, make-interfaces-feel-better, transitions-dev, transitions-polish (bevat schudden bij fouten, shimmer en "thinking states"), no-slop (alleen Engels).
- De publieke API van LanguageTool niet voor een automatische poort: de regels zeggen "Do not send automated requests".

## Poorten

Bestaan sinds ronde 1 (code in `scripts/gates/`, uitleg en meetbasis in `design/ronde-1/meting.md`):

- Zonder server: `npm run gates` draait `lint`, `typecheck`, `test`, `test:money`, `test:copy`, `contrast`, `verify:rtl`, `lint:design` en `check:csv` na elkaar, met een samenvatting. `npm run build` apart.
- Met een productiebuild op poort 3210 (`npm run build`, dan `npm run start`): `npm run shots`, `npm run measure`, `npm run lighthouse`, `npm run verify:header` (sinds ronde 5: geen kop en geen focus onder een vaste balk). Uitvoer in `.artifacts/` (niet in git). Het dashboard alleen met `SHOTS_ADMIN_USERNAME` en `SHOTS_ADMIN_PASSWORD_FILE` (het wachtwoord in een bestand, nooit op de opdrachtregel).
- Nog te bouwen: `test:spelling` (ronde 16).

Alles groen voor een commit. Tot de rondes die ze oplossen, zijn `test:copy`, `measure`, `lighthouse` en `verify:header` rood op de bekende fouten uit de audit: een ronde mag het aantal fouten niet laten stijgen. `contrast` is groen sinds ronde 3 en moet groen blijven.

## Git en geheimen

- Nooit `.env` of `.env.local` openen, tonen of committen. Een sleutel of wachtwoord nooit in een commando, zoekpatroon of scriptargument.
- Voor elke commit: `git status --short` tonen en wachten op akkoord. Commit per ronde.
- Geen force-push, geen geschiedenis herschrijven, niets verwijderen zonder te vragen.
