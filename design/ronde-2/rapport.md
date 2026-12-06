# Ronde 2: bedragen en datums

Stand: 6 december 2026. Techniekronde, zonder versies. Wacht op akkoord, niet gecommit.

## Wat er veranderde

- `src/lib/money.ts` herschreven zonder `Intl.NumberFormat`. Hele dinars, U+202F tussen de duizendtallen, U+00A0 voor het muntteken, Westerse cijfers in beide talen, afgerond op de dichtste dinar. Het muntteken staat in één constante per taal, `CURRENCY_SYMBOL`, voorlopig `DA` in fr en in ar.
- Nieuwe functies in hetzelfde bestand:
  - `formatDzdParts` geeft tekst, teken, getal, munt en een label voor schermlezers (`4 500 dinars`, `4 500 دينار جزائري`). Bedoeld voor een groot bedrag waar `DA` kleiner staat (ronde 9 en 11); nog nergens gebruikt.
  - `formatDzdInText` zet een bedrag tussen Unicode-isolatietekens (U+2068 en U+2069), voor een bedrag binnen een vertaalde zin. Gebruikt voor de leveringsprijs in `commander`.
  - `formatCount` en `formatPercent` voor de tellers en het percentage op `/admin/chiffres`, met dezelfde groepering.
- Nieuw: `src/lib/dates.ts`. Schrijft een datum met vaste spaties in Africa/Algiers, met eigen tabellen voor maanden en dagen. Intl leest alleen de getallen (jaar, maand, dag, uur, minuut) uit, en die zijn in elke ICU gelijk. 24-uursklok in beide talen, `1er` voor de eerste van de maand in het Frans.
- Gebruikt op elke plaats die een datum toont: de bevestiging van een bestelling (datum en ophaaltermijn), de bestelkaart en de klantenkaart in het dashboard, de juridische pagina's.
- De ophaaltermijn zegt nu "À retirer au plus tard le ...", in de winkel en in het dashboard. De termijn zelf komt nog altijd uit `pickupDeadline()` in `src/lib/checkout/pricing.ts` (precies 48 uur).
- De bedragen in het winkelmandje staan nu in `<Price>` (een `<bdi>`), zoals elders in de winkel.
- Pushmeldingen gebruiken `formatDzd` zoals voor. De CSV-export blijft zonder `DA` (`src/lib/admin/leads.ts`, ongewijzigd).

| Waar | Voor | Na |
| --- | --- | --- |
| Bedrag op `/ar` | `4.500 د.ج.` (ronde 0, Chromium 149) | `4 500 DA` |
| Bedrag op `/fr` | `4 500 DA` | `4 500 DA`, nu zonder Intl |
| Ophaaltermijn in het dashboard | "À retirer avant le" + datum van Intl | `À retirer au plus tard le mardi 8 décembre 2026 à 16:56` |
| Datum op `/ar/cgv` | maandnaam van ICU `ar` | `10 سبتمبر 2026` |

De voorbeelden in de tabel zijn uit de draaiende productiebuild gelezen, met U+00A0 en U+202F gecontroleerd per teken.

## De nieuwe poort: `npm run test:money`

`tests/money.test.ts`, 23 tests, alle groen. Hij zit in `npm run gates` en in `npm test`.

- De bedragen uit het plan (0, 250, 4 500, 12 500 en 1 234 567 DA) in fr en ar, als exacte tekst.
- Afronding, negatieve bedragen, de delen en het label, het muntteken uit de constante.
- Datums: de jaarwissel in Algiers (31 december 23:30 UTC is 1 januari 00:30), elke maand in beide talen, de ophaaltermijn van 48 uur.
- Geen gewone spatie en geen Oosterse cijfers in een bedrag of een datum.
- Geen andere formatter in `src/`: geen `Intl.NumberFormat`, `toLocaleString`, `format.number` of `format.dateTime` van next-intl, of `style: "currency"`. `Intl.DateTimeFormat` alleen in de vier bestanden die er getallen mee uitlezen (`dates.ts`, `admin/stats.ts`, `admin/leads.ts`, `checkout/pricing.ts`).

Bewijs dat de poort werkt: de oude `formatDzd` gaf in Node (ICU 77) voor ar `4.500 د.ج.`, met punten en onzichtbare richtingstekens (U+200F), en de oude code had 7 aanroepen van `format.dateTime` of `format.number` in `src/`. Beide zouden de poort rood maken.

## Stand van de poorten

| Poort | Ronde 1 | Ronde 2 |
| --- | --- | --- |
| lint, typecheck, verify:rtl, lint:design, check:csv | groen | groen |
| test | 14 tests | 37 tests, groen |
| test:money | bestond niet | groen, 23 tests |
| test:copy | rood, 98 fouten | rood, 98 fouten |
| contrast | rood, 1 fout | rood, 1 fout |
| build | groen | groen |
| shots | groen, 86 schermen | groen, 86 schermen, geen consolefout |
| measure | rood, 79 fouten | rood, 79 fouten |

Gewicht per pagina is gelijk gebleven (`/fr/panier` 253 KB tegen 252). De langste taken liggen tussen 179 en 207 ms, tegen 167 tot 188 in ronde 1. Dat verschil kan schommeling zijn: niet bewezen, want ik heb maar één run gedaan. Lighthouse heb ik in deze ronde niet gedraaid.

## Nieuwe Arabische tekst, na te lezen door een moedertaalspreker

- `confirmation.pickupDeadline`: `يُستلَم في أجل أقصاه {date}` (was `يُستلَم قبل {date}`).
- De maandnamen zijn nu de Algerijnse van CLDR `ar-DZ` (جانفي، فيفري، مارس، أفريل، ماي، جوان، جويلية، أوت، سبتمبر، أكتوبر، نوفمبر، ديسمبر). Voorheen gaf de locale `ar` de Egyptische namen (يناير ...).
- De dagnamen, en de vorm `الأحد، 6 ديسمبر 2026 في 18:00` voor datum en uur.
- Het label voor schermlezers `دينار جزائري` (nog nergens zichtbaar).

## Wat nog niet klopt of niet bekeken is

- De letters: de huidige fonts (van Google) hebben geen U+202F. De browser neemt dat teken uit een systeemfont. Op de screenshots staat een smalle spatie (`4 500 DA` op `/ar/panier`), maar dat hangt van de telefoon af. Ronde 3 lost dat op met de eigen subsets.
- De leveringsprijs in een zin op `/ar/commander` (met de isolatietekens) heb ik niet in de browser gezien: de screenshots kiezen "retrait".
- De labels voor de datum op de juridische pagina's hebben een gewone spatie voor de dubbele punt (`Dernière mise à jour :`), ook in het Arabisch. Dat is werk voor de taalronde, niet voor de formatter.
- `.claude/skills/dz-ecommerce` en `beh-domain` beschrijven nog de oude formatter met `Intl.NumberFormat('fr-DZ')`. Ik heb ze niet aangepast, want de skills blijven ongemoeid zonder opdracht.
- Het muntteken op `/ar` (DA of دج) is nog niet beslist. Het staat in `CURRENCY_SYMBOL` in `src/lib/money.ts`.
