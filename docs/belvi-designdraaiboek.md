# Belvi Web: het designdraaiboek

Nov 20, 2026 · @Amine

## Waarvoor dit draaiboek dient

Dit draaiboek bundelt alles wat belvi.site op topniveau bracht: de werkwijze, de inspiratie, de skills, de componenten, de UI- en UX-trucjes, de kwaliteitsregels en de prompts. Het is geschreven om opnieuw te gebruiken: voor belvi.io, voor klantsites, en op andere platformen zoals Lovable, v0, Cursor, Framer of Webflow. Sinds 5 december 2026 geldt het ook voor apps en AI-functies: het is aangevuld met het ontwerponderzoek voor de app Eutaxia (13 rapporten).

Wat je meeneemt naar elk platform:

- **De werkwijze** (sectie 2) werkt overal waar je met een AI-bouwer in rondes kan werken.
- **De trucjes** (sectie 6) zijn technieken, geen code. Elk platform met React, CSS en een animatiebibliotheek kan ze bouwen.
- **De regels** (secties 7 tot en met 13) plak je in de vaste instructies van het platform (CLAUDE.md, de projectkennis van Lovable, de systeemprompt van v0).
- **De prompts** (sectie 14) zijn sjablonen: vul de merkgegevens in en plak ze.
- **Voor een app** lees je eerst sectie 10 (native skelet) en sectie 12 (AI-schermen). De rest geldt ook.

Niet in dit draaiboek: de API's voor beeld en video (Sume, ElevenLabs). Die staan in de projectdoc `claude/overdracht-video.md`.

## De werkwijze

Het verschil kwam niet van één component, maar van een vaste werkwijze in korte rondes, met altijd een vergelijking naast de beste sites en apps. De eerste versie was te braaf omdat de opdracht om rust en eenvoud vroeg. Vanaf het moment dat de lat op Awwwards-niveau lag, met deze werkwijze, ging het niveau omhoog.

**Eén ronde, telkens dezelfde stappen:**

1. **Eén onderdeel per ronde.** Een sectie, of een onderdeel zoals de knoppen of de menubalk. Nooit de hele site in één keer.
2. **Referenties bestuderen.** 4 à 6 sterke voorbeelden openen in een echte browser. Per voorbeeld in één regel: welke techniek, en wat we ervan leren. Niets kopiëren.
3. **Twee à drie echt verschillende versies** achter een keuzeschakelaar (toetsen 1 tot 3), op een aparte ontwerppagina met noindex.
4. **Nakijken.** Een designcritique met een detector voor AI-fouten, een review van de animaties, een prestatiemeting, en een onafhankelijke review die het werk niet zelf maakte.
5. **Meten.** Framerate met de CPU 4x vertraagd, Lighthouse mobiel, CLS.
6. **STOP.** Hooguit drie screenshots, de cijfers, een eerlijk oordeel naast de referenties, en wat de bouwer van jou nodig heeft. Er gaat niets online.
7. **Kiezen en doorvoeren.** Jij kiest, de bouwer voert door, de ontwerppagina verdwijnt met een doorverwijzing, alle poorten groen, pushen.

**De maatstaf:**

- Lijkt het op een template of op "een nette AI-site", dan opnieuw.
- Op de computer mag het zwaar zijn (video, WebGL, gelaagde scroll). Op de gsm een lichtere versie met stille beelden.
- Reduced-motion krijgt altijd een mooi stil eindbeeld.
- Beslis vóór je laat genereren: kleuren, letters, layout en één signatuur (sectie 9). Een af ontwerp achteraf minder generiek maken lukt slecht.
- Kijk ook naar de taak: vindt iemand binnen tien seconden wat hij moet weten of doen? Mooi alleen is geen bewijs.

**De drie lagen** (uit het artikel van @exploraX\_): niet alles in 3D, maar (1) gegenereerde video voor een personage of hoofdbeeld, (2) hooguit één echt 3D-object dat op de bezoeker reageert, en (3) scroll en typografie die alles verbinden.

**Vaste bestanden in de repo:** `CLAUDE.md` (werkregels, de lijst "Afwerking vóór lancering", de fase-planning) en `DESIGN.md` (alle tokens: kleuren, letters, maten, schaduwen). Elke nieuwe kleur of maat moet eerst in `DESIGN.md`.

## Inspiratie

We leerden van deze sites de techniek, nooit het beeld of de code.

| Referentie | Wat we eruit haalden | Waar op de site |
| --- | --- | --- |
| Apple (productpagina's AirPods, iPhone) | Video die beeld per beeld meespeelt met het scrollen, in een vastgezette sectie | Signature-demo: het openbreken van de praline |
| Igloo Inc | Het hoogste niveau: een doorlopend 3D-verhaal | De lat voor Signature v2, niet om na te bouwen |
| Lusion | 3D dat op de muis reageert; tekst die wegschuift en een pijl die inschuift | De 3D-praline; ideeën voor knoppen |
| Rive en Duolingo | Een personage met toestanden (rust, kijken, zwaaien, blij) dat de site warm maakt | Het gouden figuurtje |
| GrokBot (Benji Taylor) en Dotts | Een levendige, glanzende 3D-blob met karakter | De stijl van het figuurtje |
| Linear | Typografie, donkere vlakken, lichtranden; een menubalk die pas glas wordt na het scrollen; alleen het stukje rand waar de muis is licht op | De basis-UI, de menubalk, de gouden rand op kaarten |
| Stripe | Kaarten die af aanvoelen; een pijl waarvan de schacht groeit; één zin die draagt, daarna alleen ware feiten | Pakketkaarten, knoppen, over ons |
| Raycast | De lichte bovenrand van een knop als inset-schaduw; een zwevende ronde menubalk | De hoofdknop Gegoten, de menubalk Eiland |
| Vercel | Een haarlijn uit een box-shadow, zodat de layout niet verspringt; labels boven het veld | Menubalk, contactformulier |
| ElevenLabs Feature Cards (recent.design) | Kaarten met een lopende video erin | De portfoliokaarten |
| Sedrus Paper Airplanes Footer (recent.design) | Een footer die tot leven komt als de muis nadert | De footer met de gouden lens en het figuurtje |
| Shader Page Transition (recent.design) | Een overgang tussen pagina's met licht | De gouden lichtbaan tussen pagina's |
| Refokus | De laadtekst op de knop; het bedankmoment vult het hele vlak | Het bedankmoment van het formulier |
| Locomotive | De stad als motief, niet als versiering | Over ons met de kaart van Brussel |
| rauno.me | Een stem in plaats van een gezicht | Over ons zonder foto |

**Bronnen om te bladeren** (alleen kijken, niets kopiëren):

- [inspora.design](https://inspora.design), ook de categorie Motion
- [footer.design](https://footer.design) voor footers
- [posts.design](https://posts.design)
- [recent.design](https://recent.design) voor losse interacties
- [icon.museum](https://icon.museum)
- Awwwards (Site of the Day) als lat

**Onderzoek voor formulieren:** Baymard, Nielsen Norman Group, Smashing Magazine en GOV.UK. Kernregels: een veld keuren als je het verlaat, een leeg veld pas bij het versturen afkeuren, labels boven het veld.

Voor apps leerden we van deze voorbeelden, opnieuw alleen de techniek:

| Referentie | Wat we eruit haalden |
| --- | --- |
| Tide Guide (Apple Design Award 2026) | Eén beeldteken, de getijdencurve, op elke schaal herhaald. Voor Eutaxia werd dat de termijnlijn |
| Things 3 | Rust door lijnen in plaats van kaarten, een groot dagnummer als kop per dag, dingen die openvouwen op hun plek |
| Linear (refresh 2026) | Rust door veel kleine, precieze aanpassingen en neutralen met een tint |
| Wise en Monzo | Eén eigen kleur hard ingezet op een rustige basis; een expressieve letter voor koppen en een leesbare voor tekst |
| Flighty | Saai duidelijke informatie: een statuszin boven ruwe cijfers |
| Telegram | Tab-iconen die één keer bewegen bij het wisselen |
| Gentler Streak en (Not Boring) | Eén voelbaar moment met tien keer meer afwerking, en succes zonder feest |
| NHS App en GOV.UK | Instellingen via je profiel, statuslabels in woorden met een datum, hulp op elk scherm |
| Headspace | Warmte zonder kinderachtig te worden; keuzes in een onderblad |

Bronnen om te bladeren voor apps: de [Apple Design Awards](https://developer.apple.com/design/awards/), Google Play Best of, de schermen in de App Store en de Play Store, en [ScreensDesign](https://screensdesign.com/) voor echte opnames van instellingen, account wissen en lege schermen.

## Skills, tools en stack

Elke skill heeft één taak, zodat ze elkaar niet tegenspreken.

| Taak | Skill of tool | Wat het doet |
| --- | --- | --- |
| Design en designsysteem | Impeccable (in projectscope, telemetrie uit) | Commando's van shape tot polish, en een lokale detector voor typische AI-fouten. `/impeccable critique` na elke versie |
| Huisstijl vastleggen | DESIGN.md (google-labs-code/design.md, vastgepind op 0.4.0) | Eén bestand met alle tokens; `lint:design` controleert of de code ze volgt |
| Beweging | Emil Kowalski-skills: animate, choreograph, review-animations, animation-performance, prototype, learn-taste, emil-design-eng | Bouwt, beoordeelt en meet animaties. `prototype` maakt versies achter een keuzeschakelaar. `review-animations` en `prototype` start je zelf met een slash-commando |
| Scroll-verhalen | GSAP-skills: gsap-scrolltrigger, gsap-plugins, gsap-react | Alleen de techniek van ScrollTrigger en SplitText; wat er beweegt beslist Emil |
| Moderne webtechniek | Modern Web Guidance 1.0.1 (lokaal) | View Transitions, CSS, browsersteun |
| Schrijven | belvi-web-schrijfstijl en belvi-web-francais (eigen skills) | Korte zinnen, geen hype, een lijst verboden AI-zinnen; Belgisch Frans |
| Spelling | LanguageTool (nl-BE, fr-BE) | De poort `test:spelling` over alle zichtbare teksten, meta's en `llms.txt` |
| Screenshots en metingen | Playwright met Chromium | Screenshots na `document.fonts.ready`, traces, framerate met CPU 4x |
| App-onderdelen (Expo SDK 57) | expo-router, Reanimated 4.5, gesture-handler, expo-haptics, @expo/ui, FlashList, expo-symbols | Echte tabbalk, onderbladen, schakelaars en lijsten, met beweging op de UI-thread (sectie 10) |

**De stack van belvi.site:** Next.js 16 met route-groepen voor NL en FR, Tailwind 4, Motion 12, GSAP (ScrollTrigger, SplitText), React Three Fiber met drei voor het ene 3D-object, de View Transitions API van de browser, Web3Forms voor het formulier, gehost op Cloudflare Workers via OpenNext.

**Bewust niet gebruikt** (overlap of risico):

- Taste skill en Hallmark: een tweede designsmaak naast Impeccable.
- frontend-design, UI UX Pro Max, make-interfaces-feel-better, Vercel web-design-guidelines: overlappen met Impeccable of Emil.
- LottieFiles motion-design-skill: overlapt met Emil.
- Betalende MCP's met UI-referenties (Uizze, details.so): niet nodig.

## Componentbibliotheken en licenties

Uiteindelijk staat er geen code van derden op belvi.site: alles is zelf gebouwd op de eigen tokens. De bibliotheken dienden als naslag, en dat is ook het advies voor andere projecten.

| Bibliotheek | Licentie | Oordeel |
| --- | --- | --- |
| Magic UI | MIT (Pro is betaald) | Naslag. Effecten lopen vaak eindeloos en houden geen rekening met reduced-motion |
| Motion Primitives | MIT | Bruikbaar idee: de glijdende achtergrond achter een actieve link. Zelf in CSS nagebouwd |
| 21st.dev | Per component (soms "unknown") | Per component nakijken; veel is herverpakte Magic UI; installeren vraagt een account |
| Origin UI (nu coss.com) | MIT | Goede velden, geen beweging |
| shadcn/ui | MIT | Pas nodig bij uitklapmenu's en dialogen |
| React Bits | Commons Clause | Niet gebruiken: beperkt commercieel gebruik |
| Aceternity UI | Onduidelijk | Niet gebruiken zolang de licentie niet duidelijk is |

**Regels die we volgen:**

- Alleen MIT of gelijkaardig. Per component de licentie nakijken en de bron melden.
- Neem een component over als code in de repo, nooit als afhankelijkheid die je niet beheerst.
- Zet hem altijd op de eigen tokens uit `DESIGN.md`. Een component in zijn eigen kleuren en letters breekt het geheel.
- Neem alleen wat iets toevoegt. Het geheel moet één ontwerp blijven, geen verzameling effecten.
- **In een app eerst het platform.** Tabbalk, onderblad, schakelaar, lijst en datumkiezer komen van het systeem (expo-router, @expo/ui). Teken ze nooit na: een kopie mist het gedrag.

## UI- en UX-trucjes per onderdeel

De site voelt premium door veel kleine, verzorgde details die samen één idee dragen: "het licht gaat aan". Hieronder per onderdeel wat we deden en waarom.

### Huisstijl

- **Kleuren als tokens:** goud #C9A24B, goud-licht #E2C27A, brons #7A5A14 voor tekst op licht, inkt #0E1216, papier #FAF9F6, een eigen foutkleur terracotta #A8432B. Goud op papier haalt geen contrast, dus daar wordt het brons.
- **Letters:** Inter Tight voor alles, met het contrast uit grootte en gewicht. belvi.site zette één schuin accentwoord per kop in Instrument Serif. Sinds 2026 staat dat op de lijst van AI-tekens (sectie 9): herhaal het niet in nieuwe projecten en herzie het op belvi.site.
- **Ritme donker, licht, donker:** secties wisselen tussen inkt en papier, met afgeronde panelen in plaats van harde sneden.
- **Geen monoletters voor labels.** belvi.site gebruikte ze voor kleine labels (pakket, stap, "vanaf"), maar ook dat staat sinds 2026 op de lijst van AI-tekens. Kleine labels komen in de gewone letter, met tabelcijfers voor getallen.

### Hero

- **Een lichtbundel** van rechtsboven die de inhoud uitlicht; de rest zakt in het donker.
- **De Stapel:** echte schermafdrukken van eigen sites in 3D, schuin gestapeld, die bij het scrollen rechtdraaien en op hun plaats vallen. Kanteling hooguit 38°, anders zie je de achterkant.
- **De kop komt regel per regel binnen** (SplitText).
- **Kleine afwerking:** een heel fijne filmkorrel (die pauzeert buiten beeld), een zacht licht dat de muis volgt, een magnetische hoofdknop, een scrollvoortgang (01 / 04 met de naam van het project).

### Het figuurtje (mascotte)

- **Clips met toestanden:** rust (lus), zwaaien, wijzen, blij, opduiken en wegduiken. Een kleine regisseur kiest welke clip speelt.
- **Op effen magenta gemaakt en uitgeknipt.** Voor transparantie in elke browser, ook Safari: **stacked alpha**, één gewone H.264-video met de kleur bovenaan en het masker onderaan, samengevoegd door een klein WebGL-shadertje. WebM met alfa als alternatief, een WebP als stil beeld.
- **Het reist mee:** duikt bij elke sectie aan een andere kant op, met één korte zin in een ballon. Die zin staat ook op de pagina, want het figuurtje is versiering (`aria-hidden`).
- **Harde regels:** nooit over tekst, knoppen of kaarten (meten op 1280, 1440 en 1920 breed); op de gsm kleiner en in een hoek; onder reduced-motion stil. Clips op 640 px voor scherpte op retina.
- **Het blijft staan tijdens de paginaovergang** terwijl de pagina eronder wisselt.

### Signature-demo (het showstuk)

- **Eén 3D-object** (de praline) dat met de muis meedraait.
- **Het moeilijkste moment als video:** het openbreken lukte in 3D niet geloofwaardig, als fotorealistische clip wel. De clip scrubt mee met het scrollen; elk beeld is een keyframe, zodat ook achteruit vlot loopt (2 MB voor 121 beelden).
- **Naadloze overgang 3D naar video:** de 3D gaat in exact dezelfde hoek en grootte liggen als het eerste videobeeld; dezelfde lichtrichting; het marmer van de video ligt al vanaf het begin onder de 3D.
- **Vooraf laden in een rustig moment** (`requestIdleCallback`): het chunk, de shaders compileren, één beeld vooraf tekenen. Zo daalde de hapering van 321 ms naar 10 à 20 ms.

### Portfolio

- **Kaarten met een lopende video van de echte site:** een rustige scroll van 7 seconden, met Playwright opgenomen als reeks schermafdrukken (de menubalk blijft staan). Eerst 2,4 seconden stil op de bovenkant, en opnieuw van boven telkens de kaart in beeld komt.
- **Speelt alleen in beeld**, kiest AV1 als de computer dat zuinig decodeert, anders H.264. Elke video onder 1,5 MB, met poster.
- **Hover:** de kaart kantelt licht naar de muis (hooguit 6°) en het goud licht op op de rand, waar de muis is. De gouden rand staat al onzichtbaar op een eigen laag, zodat de eerste hover niets nieuws moet tekenen.
- **Asymmetrisch ritme:** één grote kaart met twee kleine, daarna gespiegeld. Het laatste vak is de weg naar een gesprek.
- **Eerlijkheid:** een demo heet "Demo, verzonnen merk"; labels staan onder het beeld, nooit over de site in de video.

### Werkwijze

- **Vastgezette sectie** met een gouden lijn die zich van stap naar stap tekent; het figuurtje reist erboven mee.
- **Een venster dat per stap groeit:** notitie, voorstel, schets in lijnen, het echte ontwerp op een testadres, de live site. Zo is er tijdens de hele scroll iets te zien.
- **Het licht groeit mee** met elke stap; bij "Live" gaat het helemaal aan en verschijnt de knop.
- **Prestatieles:** tientallen CSS-overgangen tegelijk gaven lange taken. Oplossing: groepen in plaats van losse lijntjes, alleen dekking en schaal animeren, kleur en schaduw meteen wisselen.

### Over ons

- **Sterk zonder foto:** een eigen kaart van het Brussels Gewest in een gouden lijn die zich tekent, met lichtpunten alleen waar echt iets is.
- **Een handtekening** in het schuine accent, later in te wisselen voor een echte als SVG.
- **Een foto die nog ontbreekt wordt niet getoond**, nooit een lege plek of een AI-beeld van een persoon.

### Contact en formulier

- **Twee wegen naast elkaar:** een gesprek inplannen (link naar de agenda, geen zware iframe) of een kort bericht.
- **Labels boven het veld**, een veld gekeurd als je het verlaat, een leeg veld pas bij het versturen; de fout bij het veld, met een teken en "Fout:" voor schermlezers.
- **Pakketkaartjes met "voor wie"**, waarvan het hele kaartje het tikdoel is.
- **Verzenden:** eerst de draaier tonen, dan de actie starten (anders hapert het); de knop blijft focusbaar.
- **Bedankmoment:** "Bedankt, *Sara*." met de voornaam schuin, "We schrijven naar …" zodat je een tikfout ziet, het figuurtje blij. Het vlak houdt de hoogte van het formulier, zodat de footer niet verspringt. De focus gaat naar de kop, zonder zichtbare ring (`tabindex="-1"`).
- **Achter de schermen:** honeypot in plaats van captcha, limiet per IP, utm-bron en herkomstpagina als verborgen velden.

### Knoppen (één systeem)

- **Hoofdknop "Gegoten":** zacht verloop in het goud, een lichte bovenrand (alleen een `inset` box-shadow), een korte schaduw, een druk van 0,1 s bij het klikken, een pijl die verschuift. Onder het verloop een effen goud waartegen het contrast gemeten wordt.
- **Tweede knop:** een onderlijn die zich van links tekent en naar rechts terugtrekt.
- **Magneet alleen op de grote knop**; een knop in een formulier beweegt niet.
- **Focusring:** goud op donker, inkt op papier; de ring volgt de vorm van de knop.
- **Vaste maten** 56, 48 en 44 px, allemaal uit één component.

### Menubalk "Eiland"

- **Een zwevende ronde balk van glas** die bij het scrollen smaller wordt, verdwijnt bij naar beneden scrollen en terugkomt bij naar boven.
- **Een gouden streepje schuift** naar de actieve pagina.
- **Glas op 90 à 94% dekking**, anders haalt de tekst boven papier het contrast niet.
- **Ankers landen niet onder de balk** (`scroll-padding-top: 6rem`); "Naar de inhoud" zit in de balk.
- **Gsm-menu:** volledig scherm, de pagina's komen één voor één binnen, de knop onderaan, het figuurtje zwaait; de focus blijft in het menu, Esc sluit het.
- **In de paginaovergang** begint de nieuwe balk in de stand van de vorige en wordt dan breed, zodat hij niet springt.

### Paginaovergangen

- **View Transitions API van de browser**, zonder extra bibliotheek: de oude pagina zakt weg in het donker, een gouden lichtbaan trekt over het scherm, de nieuwe pagina komt uit het licht. 520 ms.
- **De menubalk en het figuurtje blijven staan.**
- **Alleen transform, opacity en filter**, zodat alles op de grafische kaart draait (clip-path liep op de hoofdthread en is vervangen).
- **Toegankelijk:** de focus gaat naar de nieuwe h1; bij terug blijft de scrollpositie; geen overgang bij de terugknop, een taalwissel of reduced-motion; op de gsm een overvloeier van 200 ms.

### Footer

- **Een groot, gedimd woordmerk** "Belvi Web" met een gouden lens die de muis volgt; het figuurtje woont er en zwaait als je dichtbij komt.
- **Het woordmerk staat als CSS-inhoud**: het blijft decoratie en telt niet als tekst voor de contrastcontrole.
- **Geen dode links:** sociale media en de privacyverklaring verschijnen pas als ze bestaan.

## Prestatie- en kwaliteitsregels

Veel beweging en toch Lighthouse mobiel 95 tot 100: dat kan alleen met vaste regels die bij elke ronde gemeten worden.

**De lat:**

| Meting | Doel |
| --- | --- |
| Langste beeld bij CPU 4x vertraagd | onder 50 ms |
| Lighthouse mobiel, prestaties | minstens 90 (85 voor zware secties) |
| Lighthouse toegankelijkheid | 100 |
| CLS | 0 |
| Video per kaart | onder 1,5 MB |
| Contrast tekst / grote elementen | 4,5:1 / 3:1 |

**Technieken die het mogelijk maken:**

- Animeer alleen `transform`, `opacity` en `filter`. Breedte, hoogte, clip-path, kleur en schaduw lopen op de hoofdthread.
- Laad zware dingen vooraf in een rustig moment (`requestIdleCallback`): 3D-chunks, shaders, de volgende clip.
- Pauzeer wat niet in beeld is: video's, de filmkorrel, de 3D-lus.
- Zet een hover-effect al onzichtbaar op een eigen laag, zodat de eerste hover niets nieuws moet tekenen.
- Geen grote vervaagde schaduwen bij hover, geen overvloeimodi op een korrel over de hele pagina.
- Letters met `font-display: optional`: geen verspringing, het vervangfont alleen bij een traag eerste bezoek.
- Op de gsm stille beelden in plaats van video en 3D.
- Bij een hapering: eerst een trace en de oorzaak vinden, nooit de meting aanpassen.

**Toegankelijkheid die altijd meekomt:** alles met het toetsenbord, een zichtbare focusring die de vorm volgt, focus naar de nieuwe kop na een paginawissel of verzending, `aria-hidden` op versiering met dezelfde tekst ook op de pagina, reduced-motion met een stil eindbeeld, tikdoelen groot genoeg.

**Voor apps komt daarbij:** een reactie binnen 100 ms op elke tik, geen beeld boven 16,7 ms (8,3 ms bij 120 Hz), tikdoelen van 44 pt op iOS en 48 dp op Android, alles bruikbaar bij 200 % tekst, "Beweging beperken" live gevolgd, en elke beweging getest op een goedkope Android in een release-build.

**Poorten in de repo** (alles moet groen zijn voor een commit):

- `verify` op alle routes: onder andere dat geen kop onder de vaste menubalk valt (met een zelftest die bewijst dat de controle werkt), plus `verify:regels`, `verify:meta`, `verify:schema`, `verify:taal`, `verify:focus`, `verify:informatie`.
- `test:copy` (verboden zinnen, hooguit 12 woorden per zin), `test:spelling` (LanguageTool), `test:guards`, `test:audit`.
- `contrast`, `lint:design` (tokens uit DESIGN.md), `scan:secrets`, `lint`, `typecheck`, `build`, `rooktest`.

**Screenshots:** pas na `document.fonts.ready`, bij een tweede bezoek, altijd in `design/ronde-N/` in de repo, hooguit drie per STOP.

## Taal zonder fouten en zonder AI-toon

Een mooi design valt om door één AI-zin of spelfout. Daarom staat de taal onder dezelfde poorten als de code.

**Nederlandse schrijfregels:**

- Korte zinnen, hooguit 12 woorden op de site. Je-vorm naar de klant, wij-vorm over ons.
- Geen hype, geen buzzwords, geen anglicismen.
- Geen verzonnen cijfers, termijnen, klanten of resultaten. Wat je niet weet: `[INVULLEN]`, en online nooit zichtbaar.
- Concreet boven mooi: "Klanten zien meteen welke van de drie wasserijen het dichtst bij is" in plaats van "een sterke online aanwezigheid".

**Verboden AI-patronen** (de poort `test:copy` faalt erop):

- "In een wereld waar", "Stel je voor", "ontdek", "naadloos", "til je … naar een hoger niveau".
- "Niet alleen … maar ook".
- Drie bijvoeglijke naamwoorden op een rij.
- Em-dashes.
- Een vonkje of sterretje als icoon (het bekende AI-teken). Heeft een AI-functie toch een teken nodig, dan altijd met een woord erbij (sectie 12).
- Een begroeting met een zwaaiend handje.
- Knoppen als OK, Verzenden, Klik hier of Meer info. Een knop zegt wat er gebeurt ("Brief scannen"), en de bevestiging gebruikt hetzelfde woord.
- Vage of verontschuldigende fouten zoals "Er ging iets mis" of "Oeps". Een fout zegt wat er gebeurde, wat veilig blijft en wat je nu kan doen.
- Een leeg scherm zonder volgende stap, zoals "Nog niets hier".
- Een kop met een inleiding die hetzelfde zegt.

**Belgisch Frans:** vouvoiement, "GSM", "septante" en "nonante", een vaste spatie vóór ; : ! ? en binnen « », dezelfde regels tegen hype. Frans blijft op noindex tot een moedertaalspreker het nalas.

**Controle:** LanguageTool voor nl-BE en fr-BE over alle zichtbare teksten, meta's en `llms.txt`, met een witte lijst voor merknamen.

## Anti-AI-regels voor sites en apps

AI-design is meestal het gemiddelde van wat het model zag: net, aannemelijk en inwisselbaar. Elke keuze apart is te verdedigen, maar drie of meer standaardkeuzes samen geven "een nette AI-site". Deze regels gelden voor elk scherm: site, app of AI-functie.

### Waaraan je het herkent

- **Kleur en vlak:** paars-blauwe verlopen, tekst in een verloop, neon of gloed op donker, glas als versiering, vlekken of halo's achter de inhoud, puur zwart of wit, grijze tekst op kleur, een bleek palet waarin geen kleur durft.
- **De tweede generatie (2026):** een crème achtergrond met een schreefletter en terracotta; bijna-zwart met één fel accent (zuurgroen, vermiljoen); een krantenlook met haarlijnen zonder ronding; overal dezelfde ronde kaart met dezelfde schaduw. Ook de standaardlook per sector valt op, zoals wellness met aardetinten, veel wit en een dunne letter.
- **Letters:** Inter of een systeemletter die niemand koos; één gewicht met bijna geen verschil tussen kop en tekst; kleine labels in hoofdletters boven elke kop; één woord van de kop in een andere kleur of schuin; monoletters voor gewone labels; Title Case.
- **Opbouw:** drie gelijke kaarten op een rij; alles in kaarten, ook kaarten in kaarten; één ronding en één schaduw voor alles; een gekleurde rand aan één kant van een kaart; een icoon in een gekleurd rondje boven elke kop; alles gecentreerd; overal dezelfde witruimte; het blok "groot getal, klein label"; de vaste volgorde hero, voordelen, klanten, prijzen, FAQ; nummers zonder echte volgorde; metaregels met een middenpunt; een pijl achter elke link.
- **Iconen en beeld:** emoji als icoon; dunne lijniconen uit één bibliotheek die nergens specifiek over gaan; gemengde stijlen; een stockillustratie met twee lege zinnen.
- **Beweging:** geen beweging, of overal dezelfde fade-up; veel losse effectjes; verend nadeinen bij een wissel; pulserende "live"-stipjes; `transition: all`; een draaier waar een skelet hoort.
- **Toestanden:** alleen het mooie pad. Geen leeg, laden, fout, uit of offline, en schermen die breken bij een lange naam.

### Wat ertegen helpt

1. **Beslis vóór je laat genereren:** 4 à 6 kleuren met een naam, 2 letterrollen, een layoutidee en één signatuur. Toets dat plan aan de opdracht en herschrijf wat generiek klinkt.
2. **Eén signatuur, de rest stil.** Zet je durf op één plek, zoals de praline op belvi.site of de termijnlijn in Eutaxia. Kijk aan het eind nog eens en haal één element weg.
3. **Eén dominante kleur met één scherp accent.** Geef neutralen een tint van het merk en gebruik kleur volgens functie.
4. **Hiërarchie met echt contrast:** grootte en gewicht samen, weinig niveaus, grote sprongen ertussen.
5. **Een rondingenschaal in plaats van één ronding,** bijvoorbeeld 8 voor chips en velden, 12, 20 voor kaarten, 28 voor onderbladen en rond voor de hoofdknop. Binnen een vlak: binnenste ronding = buitenste ronding min de rand.
6. **Echte inhoud in elke schets:** echte namen, lange teksten, Nederlands en Frans. Nooit lorem ipsum, "Jan Janssens", "Acme" of ronde verzonnen cijfers.
7. **Elk scherm heeft leeg, laden, fout en klaar,** elk met één volgende stap.
8. **Optische precisie:** 1 px bijsturen waar het oog beter ziet dan de liniaal. Alles lijnt bewust ergens op uit.
9. **Lijnen, nummers en labels dragen informatie.** Versieren doen ze niet.
10. **Meet of mensen hun taak halen,** niet alleen of het er professioneel uitziet. Een mooi ontwerp scoort beter in een test, ook als niemand het beter begrijpt.

Bronnen: [Anthropic frontend-design (herschreven juni 2026)](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md), [impeccable.style/slop](https://impeccable.style/slop), [NN/g over AI-prototypes](https://www.nngroup.com/articles/ai-prototyping/), [Vercel Web Interface Guidelines](https://vercel.com/design/guidelines), [Linear, design refresh 2026](https://linear.app/blog/behind-the-latest-design-refresh). Het volledige rapport (A1, A2) staat in `Downloads\Clario\05-onderzoek\design-3\`.

## Apps: native skelet, eigen ziel

Op een telefoon vergelijken mensen je app met de apps van het systeem. Native is de vloer, het merk is het plafond: gebruik de echte onderdelen van het platform en steek het merk in de inhoud, de koppen, de kleur en één signatuur. Een nagetekende tabbalk of schakelaar mist het gedrag (terugvegen, tekstgrootte, schermlezer) en oogt meteen nep.

### Het skelet

- **Teken het toestel in elke schets:** statusbalk, Dynamic Island en home-balk. De inhoud loopt onder de balken door, binnen de veilige randen. Geen tikdoel in de gebarenzone.
- **Tabbalk:** 3 tot 5 tabs, korte labels altijd zichtbaar, een gevuld icoon voor de gekozen tab. Acties horen niet in de tabbalk. Geen rode badge.
- **Titels:** een grote titel (iOS 34/41) die bij het scrollen kleiner wordt. Op Android de eigen app-balk.
- **Lijsten in plaats van kaartensoep:** gegroepeerde rijen met de huidige waarde rechts ("Taal  Nederlands"). Een kaart alleen voor een echt apart ding, zoals een brief.
- **Onderbladen:** het onderblad van het systeem, met greep en vegen om te sluiten, één tegelijk. Een keuze met 2 tot 4 opties hoort in een onderblad.
- **Eén hoofdknop per scherm.** Andere acties krijgen een rustigere stijl, niet een kleinere maat.
- **Letters:** tekst 17/22 op iOS en 16/24 op Android, nooit kleiner dan 13. Alles werkt tot 200 % tekstgrootte; bij grote tekst stapelen de delen onder elkaar.
- **Tikdoelen:** minstens 44 × 44 pt op iOS en 48 × 48 dp op Android.
- **Glas:** alleen op de bedieningslaag (tabbalk, knoppen bovenaan), nooit op de inhoud of achter tekst. Test met "Verminder transparantie". Op een goedkope Android geen blur.
- **Android is geen iPhone:** de terugknop en het teruggebaar werken overal, ook in onderbladen. Geen iOS-pijltjes op Android.

### Instellingen en je gegevens

- Een rondje met je initiaal rechtsboven op elke tab opent "Ik": wie je bent, instellingen, privacy, abonnement en je gegevens.
- Weinig instellingen en goede standaardwaarden. Een keuze die bij één taak hoort, staat in die taak.
- Volg het systeem voor donker en tekstgrootte, zonder eigen kopie.
- Een schakelaar toont altijd wat echt bewaard is. Lukt bewaren niet, dan springt hij terug en zegt de app dat.
- Account wissen: eerst uitleg en een knop "Eerst mijn gegevens exporteren", dan één knop met een tweede vraag. Geen "typ DELETE": dat is te moeilijk voor laaggeletterden en anderstaligen.

### Toestanden

- **Opstarten:** het eerste scherm is de achtergrond, zonder logoshow. Een eigen animatie duurt hoogstens 1 seconde.
- **Eerste waarde binnen 60 seconden:** laat mensen iets doen in plaats van slides te lezen. Geen account of toestemming vooraf.
- **Leeg:** één rustige illustratie, één zin en één knop ("Nog geen brieven. Scan je eerste brief.").
- **Fout:** wat er gebeurde, wat veilig blijft en wat je nu kan doen. Geen schuld, geen grap, geen rood.
- **Offline is een stand:** wat lokaal staat werkt verder, acties wachten in een rij.
- **Succes:** een vinkje, één korte trilling of geen, en wat nu. Geen confetti en geen lof.
- **Toestemming:** vragen op het moment dat het nodig is, met een reden. Na een weigering een weg naar de instellingen en een alternatief.

### Trillen

- Trillen bevestigt een geslaagde actie (bewaard, gescand) en beloont nooit. Een trilling werkt als beloning en doet mensen meer kopen ([Journal of Consumer Research, 2025](https://academic.oup.com/jcr/article/52/5/1043/8120234)).
- Nooit bij slecht nieuws of een fout. Altijd uit te zetten.
- Op Android liever geen trilling dan een zoemende: goedkope toestellen kunnen geen fijne patronen.

### De Expo-stapel (SDK 57)

- expo-router, met het native formSheet voor onderbladen.
- De native tabs nemen alleen stilstaande iconen aan. Wil je bewegende tab-iconen, bouw dan een eigen balk die er native uitziet (zwevend, met labels en een pil) met Reanimated.
- Reanimated 4.5 en gesture-handler voor beweging op de UI-thread, expo-haptics voor trillen, @expo/ui voor echte schakelaars, FlashList voor lange lijsten, expo-symbols voor systeemiconen.
- Valkuil: `useReducedMotion` van Reanimated leest "Beweging beperken" maar één keer bij de start. Gebruik een hook die live meeluistert.
- Test elke beweging op een goedkope Android in een release-build. Mooi op een iPhone zegt niets over een toestel van 120 euro.

Bronnen: [Apple HIG, Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars), [Material 3 Expressive research](https://design.google/library/expressive-material-design-google-research), [Poli, Native is a floor, not a ceiling](https://uxdesign.cc/native-is-a-floor-not-a-ceiling-09bc4f27ddce), [Expo, native tabs](https://docs.expo.dev/router/advanced/native-tabs/). Rapporten B1, E1, G1 en C1.

## Beweging met betekenis

Beweging toont wat er gebeurde: kort, onderbreekbaar en met een vaste betekenis. Dit geldt voor sites en apps. De techniek uit de prestatieregels blijft: alleen transform, opacity en filter.

| Moment | Duur | Hoe |
| --- | --- | --- |
| Reactie op een tik of klik | 100 tot 160 ms | schaal naar 0,97, ease-out |
| Kleine wissel (status, kleur) | 150 tot 250 ms | ease-out |
| Een deel of kaart gaat open | 300 tot 400 ms | vanuit de bron, start op schaal 0,95 tot 0,97 |
| Onderblad of venster | hoogstens 450 ms | iOS-curve of een veer zonder nadeinen |
| Vertrekken | ongeveer 70 % van binnenkomen | langs dezelfde weg terug |
| Rijen na elkaar | 30 tot 80 ms ertussen, hoogstens 6 rijen | houdt nooit iets tegen |
| Met "Beweging beperken" | 150 tot 200 ms | alleen vervagen, niets verschuift |

- **Binnen 100 ms reageren.** De actie zelf gebeurt bij het loslaten.
- **Ease-out bij binnenkomen, nooit ease-in.** Sterke ease-out: `cubic-bezier(0.23, 1, 0.32, 1)`. Een lade zoals iOS: `cubic-bezier(0.32, 0.72, 0, 1)`.
- **Veren zijn kritisch gedempt.** Nadeinen hoogstens 0,1 tot 0,2, en alleen als het gebaar vaart heeft (vegen, gooien).
- **Altijd onderbreekbaar.** Beweging houdt nooit invoer tegen, en terugvegen halverwege werkt.
- **Hoe vaker, hoe minder.** Wat je 100 keer per dag doet, beweegt niet. Iets zeldzaams, zoals de eerste keer of "bewaard in je dossier", mag rijker.
- **Alles komt uit zijn bron** en gaat langs dezelfde weg terug. Nooit vanaf schaal 0.
- **Een vaste woordenschat:** opveren = gebeurd, groter = gekozen, wisselen = status veranderd, tekenen = voortgang of bevestiging, pulseren = bezig, alleen zolang er echt iets bezig is. Eén beweging tegelijk.
- **Eén georkestreerd moment per scherm** in plaats van overal effectjes.
- **Tab-iconen** spelen één keer bij het wisselen naar die tab. Niet bij opnieuw tikken en niet bij de start, zoals in Telegram.
- **Beweging draagt nooit alleen de betekenis:** er staat altijd ook tekst, kleur of vorm bij.
- **Nooit haperen:** 16,7 ms per beeld bij 60 Hz, 8,3 ms bij 120 Hz.

Vermijden, zeker in een product voor mensen onder stress:

- confetti, streaks en badges die oppoppen;
- schudden of rood flitsen bij een fout;
- aftellende klokken en bedragen die optellen;
- lussen, ademende figuurtjes en eindeloze shimmer;
- schermvullende zooms, parallax en scroll-jacking;
- nep-wachten, zoals "AI denkt na" zonder echt werk;
- AI-magie: glinsteringen, regenboogverlopen, sterretjes. Technologisch komt uit precisie: 1-op-1 volgen, strakke timing, een kader op het juiste woord.

Bronnen: [Apple HIG, Motion](https://developer.apple.com/design/human-interface-guidelines/motion), [Apple WWDC18, Designing Fluid Interfaces](https://developer.apple.com/videos/play/wwdc2018/803/), [Emil Kowalski, great animations](https://emilkowal.ski/ui/great-animations), [Rauno Freiberg, Invisible Details of Interaction Design](https://rauno.me/craft/interaction-design). Rapporten C1 en C2.

## AI-schermen en vertrouwen

Mensen vertrouwen AI meer als ze het echte werk zien, en minder zodra iets gespeeld blijkt. Zichtbaar werk verhoogt de waarde van een dienst (Buell en Norton, "labor illusion"), maar alleen als dat werk echt gebeurt.

### Wachten

| Wachttijd | Wat je toont |
| --- | --- |
| Onder 1 seconde | niets, of achteraf een korte samenvatting van wat gecontroleerd is |
| 1 tot 10 seconden | echte stappen in de eerste persoon ("Ik zoek de datum…"); wat gevonden is, verschijnt zodra het er is |
| Boven 10 seconden | een zin dat het langer duurt dan normaal, en de vrijheid om het scherm te verlaten |

- Elke stap hoort bij een echte gebeurtenis van het systeem. Een stap die niet gebeurt, toon je niet.
- Geen kunstmatige wachttijd, geen percentages, geen succes dat vooraf vastligt. Een mislukte stap blijft mislukt, met icoon en tekst, en krijgt nooit alsnog een vinkje.
- Komen resultaten tegelijk binnen, dan verschijnen ze samen. Je spreidt ze niet uit om werk te suggereren.
- Een stap die bezig was, blijft minstens 400 ms zichtbaar, tegen flikkeren.
- Stoppen breekt het werk echt af en maakt bij opnieuw beginnen geen dubbel werk.
- In een testmodus staat zichtbaar dat er geen echte AI meedoet.
- Hele zinnen of kaarten in één keer, geen typemachine-effect: dat is vaak gespeeld en moeilijk om te herlezen.

### Wat de AI vond

- **Herkomst blijft zichtbaar:** "Gelezen met AI, nog na te kijken" tot iemand nakeek, daarna "Nagekeken door jou" met de datum.
- **Onzekerheid in woorden:** "Gevonden, kijk na", "Ik ben niet zeker, kijk goed na", "Niet gevonden, vul zelf in". Geen procenten, en geen groen vinkje voordat een mens nakeek.
- **De bron aanwijzen:** elke waarde springt naar de plek in het document, met een zoom en een kader. Een bronlink die nergens heen springt, is versiering.
- **Effecten aan de rand,** nooit over de tekst die iemand moet nakijken. Een AI-licht betekent alleen "de AI is nu bezig", nooit "dit klopt".
- **Geen gezicht of emoties** op de assistent. "Ik" in een statuszin mag wel.
- **Het vonkje nooit alleen:** altijd met een woord erbij. Noem een functie naar wat ze doet ("Brief uitleggen"), niet "AI".

### Nakijken

- Velden die een betaling, termijn, seintje of verplichting kunnen maken (bedrag, datum, rekening, mededeling, soort brief), kijkt de mens één voor één na.
- Samen bevestigen kan alleen voor gewone gegevens die op dat moment op het scherm staan.
- Wat kritiek is, beslissen het product en de code. Het vertrouwen van de AI telt daarbij niet, en twee modellen die het eens zijn, slaan geen stap over.
- Elke bevestiging kan ongedaan worden, en "Lees opnieuw" staat naast het resultaat.

### Uitleggen zonder te bevelen

- Een product dat uitlegt, zegt wat de bron vraagt: "De brief vraagt een betaling". Een losse opdracht als "Betaal" klinkt als advies van het product zelf.
- Wie nakijkt, bevestigt dat iets zo in de bron staat. Dat bewijst niet dat de vraag terecht is.
- Een algemene disclaimer wordt genegeerd. Zet een specifieke waarschuwing op het moment van beslissen ("Kijk de datum na").
- AI-tekst gaat door dezelfde taalpoort als de site: geen em-dashes, geen drietallen, geen emoji, geen chatbotzinnen.

Bronnen: [Apple HIG, Generative AI](https://developer.apple.com/design/human-interface-guidelines/generative-ai), [Google PAIR, Explainability + Trust](https://pair.withgoogle.com/chapter/explainability-trust/), [Shape of AI](https://www.shapeof.ai/), [Buell en Norton, The Labor Illusion (2011)](https://pubsonline.informs.org/doi/fpi/10.1287/mnsc.1110.1376), [Sydorenko, AI visual language](https://uxdesign.cc/ai-visual-language-how-to-help-users-spot-ai-powered-features-3272a1f77d44). Rapporten E2, F1 en G1.

## Kleur, bedragen en datums

Kleur geeft karakter, maar stuurt ook hoe gespannen mensen worden. Bedragen en datums blijven altijd heel, in elke taal en bij elke tekstgrootte.

### Kleur

- **Verzadiging en helderheid maken gespannen, de tint veel minder.** Houd grote vlakken laag in verzadiging. Felle kleur komt in kleine doses: iconen, chips, één heldvlak.
- **Kleur voor identiteit en wegwijzers, nooit als alarm.** Rood alleen voor een fout in een formulier. Kleur zegt nooit hoe ernstig of dringend iets is.
- **Status en categorie apart:** vaste tinten voor status (aandacht, klaar, fout). Categorieën, zoals de soort afzender of pagina, krijgen andere tinten.
- **Kleur is nooit de enige drager:** er staat altijd een icoon en een woord bij. Geef categorieën twee lichtheidsniveaus, zodat ze ook voor kleurenblinden verschillen.
- **Geen dood grijs:** grijs voelt verdrietig. Geef neutralen een lichte tint van het merk, en gebruik geen puur #000 of #FFF.
- **Een kleurbudget per scherm:** meer kleur op neutrale en goede momenten (start, overzicht, klaar), weinig kleur bij zware inhoud zoals een incassobrief of een crisisflow.
- **Verloop alleen analoog** (hoogstens 35° tintverschil), op hoogstens één heldvlak per scherm, of als materiaal zoals de gouden knop van belvi.site. Nooit als achtergrondwas, op tekst of in paars-blauw.
- **OKLCH om te maken, WCAG om te meten:** maak het palet in OKLCH en meet elk echt paar van tekst en achtergrond. 4,5:1 voor tekst, 3:1 voor grote tekst, iconen en randen, in licht en in donker.
- **Kies statuscodes naar het publiek:** voor mensen met weinig geld of onder stress lezen zwart-goud, glans en Engelse techwoorden snel als "niet voor mij" of "duur".

### Bedragen

- **Een vaste spatie (U+00A0) tussen "€" en het getal**, zodat ze nooit over twee regels breken: "€ 84,20". In het Frans: "84,20 €", met een smalle vaste spatie (U+202F) voor de duizendtallen: "1 234,56 €".
- **Eén formatter in code,** niet in de vertaalbestanden. Hij geeft de tekst, de delen en een uitgesproken label terug. Een test bewaakt dat geen bedrag of datum een gewone spatie bevat, ook bij grote en negatieve bedragen in NL, FR en EN.
- **Kijk na of het lettertype U+202F heeft.** Inter en Onest hebben het. Figtree, Geist, Plus Jakarta Sans, Manrope en Instrument Sans niet.
- **Tabelcijfers** voor bedragen en datums die onder elkaar staan.
- **Een groot bedrag:** "€" en de centen klein, het hele getal groot, alles op één basislijn. Bij 200 % tekst stapelt het blok.
- **Eerst wat het betekent, dan het getal.** Een bedrag zonder uitleg schrikt af.

### Datums en termijnen

- Ook datums krijgen een vaste spatie, zodat "14 december" nooit breekt.
- Schrijf "ten laatste op maandag 14 december": Taaladvies noemt "ten laatste" standaardtaal in België. "Vóór 14 december" sluit de 14e strikt genomen uit, en "tegen" is vaag. Frans: "au plus tard le lundi 14 décembre". Engels: "on or before Monday 14 December".
- Staat er in de bron "vóór 15 december" bij een gewone kalenderdatum, toon dan "ten laatste op 14 december". Bij een uur, "binnen 14 dagen" of "zo snel mogelijk" toon je de woorden van de bron en verzin je geen datum.
- Bewaar altijd de oorspronkelijke datum en tekst. De berekening gebeurt in code, nooit door de AI, en een termijn schuift nooit naar later.

Bronnen: [Wilms en Oberfeld (2018), kleur en emotie](https://www.staff.uni-mainz.de/oberfeld/downloads/Wilms-Oberfeld2018_Article_ColorAndEmotionEffectsOfHueSat.pdf), [Jonauskaite e.a. (2020), kleur in 30 landen](https://biopen.bi.no/bi-xmlui/bitstream/11250/2761614/1/Jonauskaite_etal_2020_PsychScience.pdf), [Evil Martians over OKLCH](https://evilmartians.com/chronicles/oklch-in-css-why-quit-rgb-hsl), [Unicode, regels voor regelafbreking](https://www.unicode.org/reports/tr14/), [Taaladvies, ten laatste en uiterlijk](https://taaladvies.net/taal/advies/vraag/1397/ten_laatste_uiterlijk/), [Taaladvies, vóór en voor](https://www.vlaanderen.be/taaladvies/taaladviezen/voor-voor-voor). Rapporten D1 en D2.

## Promptsjablonen om te kopiëren

Vervang wat tussen \[haken\] staat. De sjablonen werken in Claude Code en, licht aangepast, in Lovable, v0 of Cursor.

### 1. Vaste instructies (eenmalig, in CLAUDE.md of de projectkennis)

```markdown
# [Merk]: werkregels
- Niveau: Site of the Day op Awwwards (site) of een Apple Design Award (app). Lijkt iets op een template of een nette AI-site, begin opnieuw.
- Op de computer mag het zwaar zijn (video, WebGL, gelaagde scroll). Op de gsm stille beelden, minder lagen.
- Reduced-motion: een mooi stil eindbeeld. CLS 0.
- Alle kleuren, letters en maten komen uit DESIGN.md. Een nieuwe waarde eerst daar toevoegen.
- Animeer alleen transform, opacity en filter. Geen beeld boven 50 ms bij CPU 4x.
- Toegankelijkheid: toetsenbord, zichtbare focus, focus naar de nieuwe kop, aria-hidden op versiering.
- Teksten: korte zinnen, geen hype, geen verzonnen cijfers. Verboden: [lijst AI-zinnen].
- Anti-AI: geen paars-blauw verloop, geen glas op de inhoud, geen accentwoord in de kop, geen monoletters voor labels, geen kaarten in kaarten, geen gekleurde zijrand, geen pijl achter elke link, geen emoji. Eén signatuur, de rest stil.
- Elk scherm heeft leeg, laden, fout en klaar, elk met één volgende stap.
- Bedragen en datums met een vaste spatie (U+00A0), via één formatter in code. Termijnen: "ten laatste op".
- Apps: echte onderdelen van het platform (tabbalk, onderblad, schakelaar, lijst). Tikdoel 44 pt / 48 dp, 200 % tekst, "Beweging beperken" live gevolgd. Trillen alleen om te bevestigen.
- AI-functies: alleen echte stappen tonen, onzekerheid in woorden, herkomst altijd zichtbaar, geen bevel waar je uitlegt.
- Componenten alleen met MIT-licentie of gelijkaardig, overgenomen als code en op onze tokens.
- Geen beelden of code van andere sites kopiëren: leer de techniek, maak alles zelf.
- Nooit .env-bestanden openen of committen. Geen force-push. Niets verwijderen zonder te vragen.
- Screenshots pas na document.fonts.ready, in design/ronde-N/.
```

### 2. Een ronde voor één onderdeel

```markdown
# Ronde [N]: [onderdeel]
Stop bij de STOP. Hooguit drie screenshots. Er gaat niets online.

Doel: [wat de bezoeker na tien seconden moet weten of doen].
Inhoud: [alleen echte feiten; wat ontbreekt = [INVULLEN]].

Werkwijze:
1. Bestudeer 4 à 6 sterke voorbeelden van dit onderdeel ([sites]). Per voorbeeld één regel: welke techniek, wat we ervan leren.
2. Kijk wat Magic UI, Motion Primitives, 21st.dev, Origin UI en shadcn/ui al goed doen. Licentie per component nakijken.
3. Maak twee à drie echt verschillende versies achter een keuzeschakelaar op /ontwerp/[onderdeel] (noindex).
4. Laat elke versie nakijken: designcritique met detector, review van de animaties, prestatiemeting, onafhankelijke review.
5. Gsm: [lichtere versie]. Reduced-motion: [stil eindbeeld].

STOP, lever:
- de voorbeelden in één regel elk, en de componenten met bron en licentie;
- hooguit drie screenshots (computer, gsm, het detail);
- framerate bij CPU 4x, Lighthouse mobiel, CLS;
- je eerlijke oordeel naast de referenties, en je advies;
- wat je van mij nodig hebt.
Commit, niet pushen.
```

### 3. Na de keuze

```markdown
Akkoord op de STOP. Mijn keuze: versie [X], met [aanpassingen].
- Voer door op de hele site, uit één component.
- Nieuwe tokens naar DESIGN.md.
- De ontwerppagina weg, met een permanente doorverwijzing naar /.
- Alle poorten groen, volledige verify, commit en push.
Daarna het volgende onderdeel uit [fase], met dezelfde werkwijze en een STOP.
```

### 4. Een hapering opsporen

```markdown
In [sectie] zie je lange taken van [x] ms. Zoek de oorzaak voor we verder bouwen:
1. Neem een prestatieopname (trace, CPU 4x) en lees de lange taken uit: welk script, welke functie, wat gebeurt er op dat moment.
2. Los de oorzaak op. Niet maskeren door de meting aan te passen.
3. Meet opnieuw, vijf runs na elkaar.
```

### 5. Een personage of beeld genereren (zonder API-details)

```markdown
Personage: [vorm, materiaal, gezicht, uitstraling, kleur]. Niet: geen mens, geen robot, geen emoji, geen tekst.
Vier ontwerpen, vooraanzicht, neutrale pose, effen magenta achtergrond (#FF00FF), zacht studiolicht.
Clips: hetzelfde startbeeld, vaste camera, beweging per seconde beschreven.
Verboden: geen vervorming, geen extra ledematen, geen tekst, kleur blijft gelijk, achtergrond blijft effen magenta.
Lussen beginnen en eindigen op hetzelfde beeld. Budget: [bedrag], 2 à 3 versies per clip.
```

### 6. Een appscherm in rondes

```markdown
# Ronde [N]: [scherm] van [app]
Stop bij de STOP. Geen build naar een toestel, niets online.

Doel: [wat iemand na tien seconden weet of doet].
Inhoud: echte, fictieve gegevens in NL en FR, met een lange naam. Geen lorem ipsum.

Werkwijze:
1. Bestudeer 4 à 6 apps die dit scherm goed doen ([apps]). Per app één regel: welke techniek, wat we ervan leren.
2. Bouw met de echte onderdelen van het platform: tabbalk, lijst, onderblad, schakelaar. Teken niets na.
3. Maak twee à drie echt verschillende versies, met het toestel erbij (statusbalk, home-balk).
4. Elke versie heeft leeg, laden, fout en klaar.
5. Toets aan de anti-AI-regels (sectie 9), de beweging (sectie 11) en, bij AI, sectie 12.

STOP, lever:
- per versie opnames in licht en donker, bij 100 % en 200 % tekst, op 360 en 390 breed;
- de onderdelen en pakketten, met hun licentie;
- je eerlijke oordeel naast de voorbeelden;
- wat je van mij nodig hebt.
Commit, niet pushen.
```

### 7. De anti-AI-check op een screenshot

```markdown
Bekijk deze screenshots als een strenge ontwerper. Zoek elk AI-teken uit sectie 9 van het draaiboek:
- kleur: paars-blauw verloop, tekst in verloop, gloed, glas op de inhoud, puur zwart of wit, grijze tekst op kleur;
- letters: één gewicht, een accentwoord, labels in hoofdletters, monoletters;
- opbouw: gelijke kaarten, kaarten in kaarten, één ronding overal, een gekleurde zijrand, een icoon in een rondje, alles gecentreerd, nummers zonder volgorde, een pijl achter elke link;
- iconen: emoji, losse dunne lijniconen, gemengde stijlen;
- toestanden: ontbreekt leeg, laden, fout of klaar?
- tekst: em-dashes, drietallen, "niet alleen … maar ook", vage knoppen, verzonnen cijfers.
Geef per teken: waar het staat, waarom het een teken is en één concrete oplossing. Sluit af met het ene element dat weg mag.
```

## Valkuilen en lessen

De meeste fouten kwamen niet van de bouwer, maar van een te vage of te voorzichtige opdracht.

| Wat misging | Les |
| --- | --- |
| Het eerste design was te braaf | De opdracht vroeg om rust en geen video. Leg de lat expliciet hoog en geef referenties mee |
| Een gloeilampje als mascotte oogde als clipart | Een personage met eigen vorm en karakter werkt beter dan een voorwerp met een gezicht |
| Het figuurtje met een krul leek op de drol-emoji | Kijk elk silhouet na op ongewenste gelijkenissen; een spits vlammetje loste het op |
| Een roze rand rond het uitgeknipte figuurtje | Na het uitknippen de kleur van de achtergrond uit de rand halen (despill) |
| Drie rondes aan een 3D-model voor het openbreken | Stop na twee pogingen en kies een andere techniek: een fotorealistische clip werkte in één keer |
| Een kop viel onder de vaste menubalk | Een poort die het bewaakt, met een zelftest die bewijst dat de poort werkt |
| Een kaart van heel België met één lichtje | Toon de schaal waarop je sterk bent: het Brussels Gewest in plaats van het land |
| Nummers 01–03 zonder volgorde | Nummers alleen als er echt een volgorde is, anders is het versiering |
| Een claim zonder bewijs vlak voor de knop | Concreet beschrijven wat je doet, niet wat het oplevert |
| Glas te doorzichtig boven papier | Contrast gaat voor het effect; glas op 90% of meer |
| Een focusring op de bedankkop | Geen ring bij focus die het script zet, wel bij het toetsenbord |
| Foutmeldingen in de focuskleur | Een eigen foutkleur, met een teken erbij |
| Componenten met een vage licentie | Altijd de licentie nakijken; bij twijfel zelf bouwen |
| Screenshots in een tijdelijke map of vóór de letters geladen | Vaste map in de repo, na `document.fonts.ready` |
| Een rustig app-ontwerp oogde "door AI getekend" | Warm wit, één vriendelijke letter, overal dezelfde ronding en dunne lijniconen vormen samen de standaardlook. Geef één dominante kleur, een rondingenschaal, een native skelet en echte toestanden |
| Appschetsen zonder statusbalk, tabbalk of toestanden | Teken altijd het toestel en de echte onderdelen, anders lijkt een app op een webpagina |
| "€" op de ene regel en "84,20" op de volgende | Een vaste spatie in één formatter, en een test die gewone spaties in bedragen en datums weigert |
| "Vóór 15 december" in de eigen tekst | "Ten laatste op 14 december" is duidelijk en nooit een dag te laat. De tekst van de bron blijft bewaard |
| "Betaal" boven een bedrag in een uitleg | Zeg wat de bron vraagt ("De brief vraagt een betaling"), anders klinkt het als advies van het product |
| "De rest klopt" over alle overige velden | Samen bevestigen alleen voor zichtbare, gewone gegevens. Kritieke velden kijkt de mens één voor één na |
| Bewegende tab-iconen gevraagd, terwijl de native tabs alleen stilstaande iconen nemen | Kies bewust vóór je bouwt: native tabs met stilstaande iconen, of een eigen balk die er native uitziet |

**Vier lessen om mee te nemen naar elk project:**

1. **Eén onderdeel per ronde, met versies om uit te kiezen.** Kiezen tussen drie concrete versies is sneller en beter dan beschrijven wat je wil.
2. **Meet alles, elke ronde.** Mooi en traag is niet premium.
3. **Eerlijkheid in elk detail:** geen verzonnen cijfers, geen lege plekken online, demo's als demo gemarkeerd. Dat bouwt meer vertrouwen dan elk effect.
4. Native is de vloer, het merk het plafond. Eerst de echte onderdelen van het platform, dan één eigen signatuur, en de rest stil.
