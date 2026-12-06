# Na ronde 3: letters vooraf laden en de poort test:copy

Stand: 6 december 2026. Gecommit samen als `copy: test:copy groen, letters zonder preload`.

## Stap 5: waarom geen pagina de letters vooraf laadt

### De oorzaak

Next 15.5.29 vult `.next/server/next-font-manifest.json` in `NextFontManifestPlugin` (`node_modules/next/dist/build/webpack/plugins/next-font-manifest-plugin.js`). Die plugin herkent een lettertype aan deze regel:

```js
mod.request.includes('/next-font-loader/index.js?')
```

Op Windows is `mod.request` een absoluut pad met backslashes. De regel past dus nooit, en het manifest blijft `{"pages":{},"app":{}}`. Op Linux, zoals later op de VPS, past hij wel.

Hoe ik dat zag:

- Een tijdelijke webpack-plugin tijdens de build (een trace van de compilatie) vond 6 lettertypemodules in de drie root layouts. Voor alle 6 gaf de controle van Next `false`. De plugin is daarna weer weggehaald.
- Het bestand voor de winkel kreeg wel de naam `22854484ec2c4b84.p.woff2`. De `.p.` betekent dat Next het vooraf wil laden. Het bleef alleen buiten het manifest.
- Dezelfde regel staat nog op canary (gelezen op GitHub op 6 december 2026).
- Upstream gemeld als vercel/next.js#102771. De bot sloot dat issue op 3 december 2026 omdat er geen link naar een reproductie bij stond. Er is geen oplossing in Next.

Het lag dus niet aan de meerdere root layouts, zoals ik eerder dacht.

### De oplossing die ik probeerde

Een kleine webpack-plugin in `next.config.ts` die na die van Next draait. Ze doet hetzelfde, met een controle die beide scheidingstekens aanvaardt, en vult alleen ontbrekende regels aan (op Linux verandert ze niets). Resultaat:

- Het manifest bevat de drie root layouts, met het Latijnse bestand.
- Statische pagina's krijgen `<link rel="preload" as="font">` in de `<head>`.
- Dynamische pagina's (de fiche, `/admin/login`) krijgen dezelfde preload als HTTP-kop `Link: </_next/static/media/22854484ec2c4b84.p.woff2>; rel=preload; as="font"`. Dat had ik eerst gemist: curl op de HTML alleen toonde niets.
- In de browser-trace start het Latijnse bestand nu op ongeveer 200 ms, samen met de CSS, in plaats van op ongeveer 590 ms na de CSS. Op `/ar` start het Latijnse bestand nu op 196 ms in plaats van 1 422 ms.

### Wat de meting zegt

`npm run measure`, drie keer per versie, op dezelfde machine en dezelfde dag, telkens een verse productiebuild. Mediaan van drie, in ms. TBT* is de som van alles boven 50 ms in de lange taken van measure; dat is niet de TBT van Lighthouse.

| Pagina | FCP zonder | FCP met | TBT* zonder | TBT* met |
| --- | --- | --- | --- | --- |
| /fr | 848 | 916 | 146 | 147 |
| /ar | 964 | 1 040 | 144 | 159 |
| /fr/friperie | 764 | 852 | 147 | 152 |
| /fr/pret-a-porter | 792 | 976 | 189 | 167 |
| /fr/p/robe-midi-fleurie-zara | 768 | 928 | 178 | 148 |
| /ar/p/lot-femme-3kg | 840 | 900 | 167 | 164 |
| /fr/panier | 764 | 856 | 176 | 144 |
| /fr/commander | 712 | 844 | 149 | 159 |

- FCP is met de preload op alle 8 pagina's later, 56 tot 184 ms in de mediaan.
- TBT* blijft binnen de schommeling tussen de runs (bijvoorbeeld 135, 210 en 144 op `/ar` zonder preload).
- Gewicht is gelijk: dezelfde 17 KB letters op `/fr`, 47 KB op `/ar`.
- measure telt in beide versies 73 fouten (64 tikdoelen, 8 lange taken, 1 CLS), net als na ronde 3.

Naast de tabellen van eerder (één run per ronde, dus minder betrouwbaar dan de mediaan hierboven):

| Pagina | FCP ronde 1 | FCP ronde 3 | Zonder preload, nu | Met preload, nu |
| --- | --- | --- | --- | --- |
| /fr | 756 | 872 | 848 | 916 |
| /ar | 760 | 920 | 964 | 1 040 |
| /fr/p/robe-midi-fleurie-zara | 652 | 736 | 768 | 928 |
| /ar/p/lot-femme-3kg | 664 | 816 | 840 | 900 |

De TBT van Lighthouse heb ik in deze stap niet opnieuw gedraaid. De cijfers van ronde 3 (`/ar` 220, robe 210, tegen 70 en 30 in ronde 1) staan dus nog open. De lange taken van measure wijzen niet op een verschil door de letters.

Waarom de preload FCP later maakt, is niet bewezen. Twee verklaringen passen bij de trace, maar ik heb ze niet apart getest:

- Op 1,6 Mbit/s neemt het lettertype van 17 KB bandbreedte af van de HTML (72 tot 80 KB, die stroomt).
- Chrome laat een vooraf geladen lettertype met `font-display: optional` kort wachten met tekenen.

Wat de keuze in de praktijk betekent:

- Zonder preload komt het Latijnse bestand op ongeveer 1 070 ms binnen. Dat is te laat voor `optional`, dus bij het eerste bezoek staat de hele pagina in het systeemlettertype. Pas vanaf de tweede pagina staat ze in Noto Kufi Arabic.
- Met preload is het lettertype op ongeveer 700 ms binnen, en dan staat ook het eerste bezoek in het eigen lettertype. De prijs is ongeveer 100 ms later eerste beeld.

### De keuze

Geen plugin. Het lege manifest is een fout van Next op Windows, en de site draait in productie op Linux. In de plaats daarvan hebben beide lettertypes `preload: false` in `src/fonts/index.ts`, zodat een build op Windows en een op Linux zich gelijk gedragen. Op een trage lijn staat bij het eerste bezoek de systeemletter, en vanaf de tweede pagina Noto Kufi Arabic uit de cache. Met `display: optional` verspringt er niets. Vastgelegd in `DESIGN.md` (Typography) en in de skill `beh-domain`.

## Stap 6: test:copy groen

`npm run test:copy`: van 98 fouten naar 0. De 45 waarschuwingen (zinnen langer dan 12 woorden) blijven; die zijn geen fout in de poort.

### Spaties

In `messages/fr.json` hebben 83 teksten een vaste spatie gekregen:

- U+00A0 voor `:` en binnen « ».
- U+202F voor `;`, `?` en `!`.

In `messages/ar.json` kregen alleen de Franse kopieën onder `admin.*` dezelfde wijziging, zodat ze gelijk blijven aan fr.json. De Arabische teksten zelf zijn op dit punt niet aangeraakt.

### Herschreven zinnen, na te lezen

Hieronder staat elke spatie voor `:` als gewone spatie geschreven; in het bestand is het U+00A0. Een em-dash in de oude tekst staat er als [em-dash].

Frans:

| Sleutel | Was | Nu |
| --- | --- | --- |
| `home.entrances.friperie.description` | Des lots de 3, 5 ou 10 kg sélectionnés avec soin. Sans taille, sans tri : un lot, un prix. | Des lots de 3, 5 ou 10 kg. Sans taille, sans tri : un lot, un prix. |
| `common.brandSubtitle` | Friperie au kilo et prêt-à-porter · Bab Ezzouar | Friperie au kilo et prêt-à-porter à Bab Ezzouar |
| `home.eyebrow` | Bab Ezzouar · Alger | Bab Ezzouar, Alger |
| `cart.quantity` (label voor schermlezers) | Quantité [em-dash] {name} | Quantité : {name} |
| `confirmation.totals.pickupFree` | Retrait en boutique [em-dash] gratuit | Retrait en boutique, gratuit |
| `confidentialite.consent.p1` | Nous ne vous envoyons de message commercial [em-dash] par téléphone ou par WhatsApp, les seuls canaux que nous utilisons [em-dash] que si vous nous en avez donné l'autorisation au préalable, en cochant la case prévue à cet effet au moment de la commande. (rest gelijk) | Nous ne vous envoyons de message commercial que si vous nous en avez donné l'autorisation au préalable, en cochant la case prévue à cet effet au moment de la commande. Ces messages passent par téléphone ou par WhatsApp, les seuls canaux que nous utilisons. (rest gelijk) |
| `admin.numbers.noData` | [em-dash] | Aucune donnée |
| `admin.pwa.install.body` | … sans la barre du navigateur [em-dash] et les notifications de nouvelle commande arrivent directement sur l'écran de votre téléphone. | … sans la barre du navigateur. Les notifications de nouvelle commande arrivent directement sur l'écran de votre téléphone. |
| `admin.push.denied` | Ouvrez les réglages du site [em-dash] le cadenas ou les trois points à côté de l'adresse [em-dash], remettez … | Ouvrez les réglages du site (le cadenas ou les trois points à côté de l'adresse), remettez … |
| `admin.push.newOrder.body` (pushmelding) | {total} · Retrait en boutique / Livraison à domicile | {total}, retrait en boutique / livraison à domicile |

Arabisch, nieuw en na te lezen door een moedertaalspreker:

| Sleutel | Was | Nu |
| --- | --- | --- |
| `home.entrances.friperie.description` | دفعات من 3 أو 5 أو 10 كيلوغرامات مختارة بعناية. بدون مقاسات وبدون فرز: دفعة واحدة بسعر واحد. | دفعات من 3 أو 5 أو 10 كيلوغرامات. بدون مقاسات وبدون فرز: دفعة واحدة بسعر واحد. |
| `common.brandSubtitle` | ملابس بالكيلو وملابس جاهزة · باب الزوار | ملابس بالكيلو وملابس جاهزة في باب الزوار |
| `home.eyebrow` | باب الزوار · الجزائر العاصمة | باب الزوار، الجزائر العاصمة |
| `cart.quantity` | الكمية [em-dash] {name} | الكمية: {name} |
| `confirmation.totals.pickupFree` | الاستلام من المحل [em-dash] مجانًا | الاستلام من المحل، مجانًا |
| `confidentialite.consent.p1` | لا نرسل إليكم أي رسالة تجارية [em-dash] عبر الهاتف أو واتساب، وهما القناتان الوحيدتان اللتان نستعملهما [em-dash] إلا إذا أذنتم لنا بذلك مسبقًا، بتأشير الخانة المخصصة لهذا الغرض عند الطلب. (rest gelijk) | لا نرسل إليكم أي رسالة تجارية إلا إذا أذنتم لنا بذلك مسبقًا، بتأشير الخانة المخصصة لهذا الغرض عند الطلب. تصلكم هذه الرسائل عبر الهاتف أو واتساب، وهما القناتان الوحيدتان اللتان نستعملهما. (rest gelijk) |

De tweede Arabische zin van `confidentialite.consent.p1` (`تصلكم هذه الرسائل ...`) is nieuw geschreven. De andere Arabische wijzigingen schrappen of vervangen alleen een teken of woord.

### Kanttekeningen

- `admin.common.error` ("Une erreur est survenue.") werd nergens in `src/` gebruikt. Hij is weg uit fr.json en ar.json.
- Twee codecommentaren citeerden een oude tekst en zijn mee aangepast: `src/lib/push/notify.ts` (het voorbeeld van de pushmelding) en `src/app/(admin)/admin/chiffres/page.tsx` ("Aucune donnée" in plaats van een streepje).
- De poort kijkt alleen naar `messages/*.json`. De plekken in de code waar een gebruiker een label met dubbele punt ziet of hoort, gebruiken nu `labelled()` uit `src/lib/punctuation.ts`: U+00A0 voor de dubbele punt in het Frans, geen spatie in het Arabisch.
  - Dashboard: `chiffres/page.tsx`, `order-card.tsx` (aantal, prijs per stuk, commune, wilaya, reden van annulering), `product-row.tsx` (gewicht, stock), en de labels voor schermlezers in `consent-toggle.tsx`, `active-toggle.tsx` en `lead-card.tsx`.
  - Winkel, in beide talen: `shop-detail.tsx` (adres, telefoon, WhatsApp) en `legal-page.tsx` ("Dernière mise à jour"). Op `/ar` stond daar een spatie voor de dubbele punt; die is nu weg.
  - De testmelding in `src/lib/push/actions.ts` en de zes Franse beschrijvingen in `src/db/seed.ts` (als escape `\u00A0` in de bron). De database krijgt die pas bij een nieuwe seed.
  - Ongemoeid: de notitie `Motif : ...` in `src/lib/admin/orders.ts`. Die gaat naar het auditspoor (`order_event.note`) en verschijnt nergens op een scherm. De kolomnamen van de CSV zijn ook ongemoeid.
- Niet in deze stap: in `order-card.tsx` en `product-row.tsx` staan nog middenpunten tussen twee gegevens, en `order-card.tsx` toont een em-dash voor een ontbrekende commune of wilaya. Dat hoort bij ronde 8 (commandes) en ronde 10 (produits).
- Spelling is niet nagekeken met LanguageTool; die poort bestaat nog niet (ronde 16).
