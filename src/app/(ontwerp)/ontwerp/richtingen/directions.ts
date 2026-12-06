/**
 * The three directions of ronde 0, as chosen by two judges out of five drafts
 * (design/ronde-0/plan.md). Colours are hex; every contrast ratio on the page is
 * computed from these values at render time (contrast.ts).
 */

export type Swatch = { name: string; hex: string; role: string };

export type Pair = {
  fg: string;
  bg: string;
  use: string;
  /** 4.5 for text, 3 for large text, icons and borders, 0 for pure decoration. */
  need: 4.5 | 3 | 0;
};

export type Direction = {
  id: "1" | "2" | "3";
  slug: "pesee" | "vitrine" | "etage";
  name: string;
  oneLine: string;
  idea: string;
  palette: Swatch[];
  pairs: Pair[];
  latin: { family: string; weights: string; why: string };
  arabic: { family: string; weights: string; why: string };
  radii: string;
  layout: string;
  dashboard: string;
  signature: string;
  audience: string;
  avoids: string[];
  risks: string[];
};

export const directions: Direction[] = [
  {
    id: "1",
    slug: "pesee",
    name: "La pesée",
    oneLine:
      "Eerlijk als een marktkraam: op elk lot staat eerst het gewicht, groot en donker, met daaronder een kleine maatlat en dan één prijs.",
    idea:
      "Bij een friperie is de eerste vraag: hoeveel kilo, hoeveel kost het. Het gewicht is het grootste gegeven op een lot. De maatlat (la réglette) loopt van 0 tot 10 kg, zodat je lots van 3, 5 en 10 kg in een lijst vergelijkt zonder te lezen. De kleuren komen van de kraam, niet van modesites: emailblauw voor knoppen en links, geel alleen voor gewicht, koel papier als grond.",
    palette: [
      { name: "Papier", hex: "#EDF1F4", role: "Grond van winkel en dashboard, koel en licht blauw getint." },
      { name: "Papier clair", hex: "#F8FAFB", role: "Vlakken: lijsten, onderbladen, velden, tabbalk, tekst op de blauwe knop." },
      { name: "Encre", hex: "#16202B", role: "Alle tekst, gewichten, prijzen, en rand, streepjes en wijzer van de maatlat." },
      { name: "Encre douce", hex: "#4B5866", role: "Tweede tekst, 'le lot', niet-gekozen tabs." },
      { name: "Trait", hex: "#6E7A87", role: "Randen van velden, steppers en keuzevakjes." },
      { name: "Bleu balance", hex: "#1F5C99", role: "De ene hoofdkleur: hoofdknop, links, gekozen tab, focusring. Nooit een status." },
      { name: "Jaune pesée", hex: "#F2BE22", role: "Het ene accent, alleen als vulling van de maatlat." },
      { name: "Ambre", hex: "#7A3F00", role: "Status 'En attente' op #FCE8D4, met telefoonicoon." },
      { name: "Vert reçu", hex: "#1C6B45", role: "Status 'Retirée' en 'Livrée' op #DDEFE4, met vinkje." },
      { name: "Rouge erreur", hex: "#B3261E", role: "Alleen voor een fout in een formulier." },
    ],
    pairs: [
      { fg: "#16202B", bg: "#EDF1F4", use: "tekst op de grond", need: 4.5 },
      { fg: "#4B5866", bg: "#F8FAFB", use: "tweede tekst in een rij", need: 4.5 },
      { fg: "#F8FAFB", bg: "#1F5C99", use: "tekst op de hoofdknop", need: 4.5 },
      { fg: "#1F5C99", bg: "#F8FAFB", use: "gekozen tab, link", need: 4.5 },
      { fg: "#6E7A87", bg: "#F8FAFB", use: "rand van een veld", need: 3 },
      { fg: "#16202B", bg: "#F2BE22", use: "wijzer en streepjes op het geel", need: 3 },
      { fg: "#7A3F00", bg: "#FCE8D4", use: "chip 'En attente'", need: 4.5 },
      { fg: "#1C6B45", bg: "#DDEFE4", use: "chip 'Retirée'", need: 4.5 },
      { fg: "#B3261E", bg: "#F8FAFB", use: "fouttekst onder een veld", need: 4.5 },
      { fg: "#F2BE22", bg: "#F8FAFB", use: "geel tegen de lege lat (versiering, de Encre-rand draagt de vorm)", need: 0 },
    ],
    latin: {
      family: "Noto Sans (het Latijnse deel van Noto Sans Arabic)",
      weights: "400 tekst, 700 koppen en prijzen, 900 alleen voor gewichtcijfers",
      why: "Eén familie voor beide schriften, dus '10 kg' en '4 500 DA' hebben op /fr en /ar dezelfde cijfers. Cijfers staan standaard op tabelbreedte.",
    },
    arabic: {
      family: "Noto Sans Arabic",
      weights: "400, 700, 900",
      why: "Open, heel leesbaar, de breedste Arabische letter van de lijst. De letter die de winkel vandaag al heeft, nu als eigen subset met U+202F.",
    },
    radii: "4 px maatlat en kleine labels, 8 px chips en velden, 12 px lijstgroepen en foto's, 20 px bovenhoeken van onderbladen, pil voor de ene hoofdknop.",
    layout:
      "Kop van 56 px met BEH en de taalknop. Tabbalk onderin: Accueil, Friperie, Prêt-à-porter, Panier. Friperie is één lijst, lichtste lot eerst: foto van 80 px, gewicht op 28 px zwaar, de maatlat, dan 'Pour qui' en '4 500 DA le lot'. Prêt-à-porter is een raster van twee kolommen zonder kaarten, filters in een onderblad.",
    dashboard:
      "Tabbalk Commandes, Clientes, Produits, Chiffres. De meldingskaart verhuist naar een scherm Réglages. De acht filterchips worden één rij 'Statut' die een onderblad opent. Op de pc vanaf 1024 px een zijbalk van 240 px, lijst en detail naast elkaar.",
    signature:
      "La réglette: een lat van 0 tot 10 kg, het gewicht van het lot in geel gevuld, een wijzer van 2 px, streepjes per kilo en een vaste rand van 1,5 px. Boven 10 kg is de lat vol met '10+'. Alleen op lots: lijstrij, lotpagina, panier en de lotrijen in het dashboard. Nooit op prêt-à-porter. Kost één div met een herhalend verloop voor de streepjes.",
    audience:
      "Het lijkt op waar ze al goedkoop koopt: een gewogen ticket, een geel gewichtsteken, blauwe emailverf, gewone cijfers. Geen zwart-goud, geen glans. Eerst leest ze hoeveel kilo, dan de volle prijs met 'le lot', dus geen rekenwerk per kilo.",
    avoids: [
      "Crème met terracotta: koel papier met emailblauw.",
      "Inter: Noto Sans en Noto Sans Arabic als één familie.",
      "Hoofdletterlabels boven koppen: weg.",
      "Alles in kaarten met één ronding: lijstgroepen en een schaal van 4, 8, 12, 20 en pil.",
      "Merkkleur als status: 'En attente' is amber, blauw is alleen actie.",
      "Een rode badge op het panier: een gewoon getal.",
    ],
    risks: [
      "Blauw met geel kan aan een meubel- of discountketen doen denken. Het geel blijft een kleine vulling. De gérante moet het op haar eigen telefoon zien.",
      "De vaste schaal van 0 tot 10 kg is een keuze: een lot van 25 kg toont een volle lat met '10+'.",
      "Het geel haalt maar 1,5:1 op de grond. Het werkt alleen zolang de Encre-rand en de wijzer blijven.",
      "Prêt-à-porter heeft geen eigen signatuur. Die helft van de winkel blijft gewoon.",
      "Het Arabische subset met 400 tot 900 weegt 125 KB. Voor de winkel volstaan wellicht 400 en 700 (niet gemeten).",
    ],
  },
  {
    id: "2",
    slug: "vitrine",
    name: "Vitrine",
    oneLine:
      "Een etalage op de telefoon: echte foto's in twee kolommen, op elke foto de prijs op een klein donker kaartje, op een lichte grond met een zweem aubergine.",
    idea:
      "BEH heeft geen etalage aan een drukke straat, dus de site is de etalage en de kleren komen eerst. Foto's in 4:5 in een dicht raster zonder kaarten. Elke foto draagt haar prijs, zodat een klant met weinig geld ziet wat ze kan betalen voor ze tikt. Eén zachte aubergine alleen voor de hoofdknop, gekozen chips en de gekozen tab. De prijskaartjes zijn inkt, geen merkkleur.",
    palette: [
      { name: "Craie", hex: "#F8F6FA", role: "Grond, bijna wit met een zweem aubergine." },
      { name: "Surface", hex: "#FDFCFE", role: "Appbalk, tabbalk, lijsten, onderbladen, velden, tekst op aubergine en op het prijskaartje." },
      { name: "Encre", hex: "#1E1323", role: "Tekst, koppen en de vulling van het prijskaartje." },
      { name: "Ardoise", hex: "#5A4D60", role: "Tweede tekst, aantal resultaten, niet-gekozen tabs." },
      { name: "Trait", hex: "#7A6E80", role: "Randen van velden en chips." },
      { name: "Aubergine", hex: "#6C3678", role: "De ene merkkleur: hoofdknop, gekozen chips, gekozen tab, focusring. Nooit op prijzen, nooit een status." },
      { name: "Ambre", hex: "#7A3F00", role: "Status 'En attente' op #FCE8D4, met klokicoon." },
      { name: "Vert", hex: "#1C6B45", role: "Status 'Retirée' en 'Livrée' op #DDEFE4." },
      { name: "Rouge", hex: "#B3261E", role: "Alleen voor een fout in een formulier." },
    ],
    pairs: [
      { fg: "#1E1323", bg: "#F8F6FA", use: "tekst op de grond", need: 4.5 },
      { fg: "#5A4D60", bg: "#FDFCFE", use: "tweede tekst", need: 4.5 },
      { fg: "#FDFCFE", bg: "#6C3678", use: "tekst op de hoofdknop", need: 4.5 },
      { fg: "#FDFCFE", bg: "#1E1323", use: "prijs op het kaartje", need: 4.5 },
      { fg: "#6C3678", bg: "#F1E2F5", use: "gekozen tab op het pilletje", need: 4.5 },
      { fg: "#7A6E80", bg: "#FDFCFE", use: "rand van een veld", need: 3 },
      { fg: "#7A3F00", bg: "#FCE8D4", use: "chip 'En attente'", need: 4.5 },
      { fg: "#1C6B45", bg: "#DDEFE4", use: "chip 'Retirée'", need: 4.5 },
      { fg: "#B3261E", bg: "#FDFCFE", use: "fouttekst onder een veld", need: 4.5 },
    ],
    latin: {
      family: "Onest",
      weights: "400 tekst, 600 labels en gekozen tab, 700 titels en prijzen",
      why: "Een warme grotesk met open vormen, minder gewoon dan Inter. Onest levert ook de cijfers op /ar, zodat prijzen in beide talen gelijk ogen.",
    },
    arabic: {
      family: "Vazirmatn",
      weights: "400 en 700",
      why: "Modern Arabisch met weinig contrast, compacter dan Noto. Het lichtste Arabische bestand van de drie (33 KB voor 400 tot 700).",
    },
    radii: "8 px velden, chips en het prijskaartje, 12 px foto's in het raster, 20 px lijstgroepen, 28 px bovenhoeken van onderbladen, pil voor de hoofdknop en filterchips.",
    layout:
      "Appbalk van 56 px. Tabbalk onderin van 64 px: Accueil, Friperie, Prêt-à-porter, Panier, gekozen tab met een gevuld icoon op een pilletje. Beide gammes als raster van twee kolommen, foto 4:5, geen kaart. Een rij 'Filtrer' bovenaan opent een onderblad. Productpagina met een galerij die op zijn plaats klikt en een vaste balk 'Ajouter au panier'.",
    dashboard:
      "Tabbalk zoals de winkel. Een rij statuschips met aantallen, 'En attente' eerst. Bestellingen als één gegroepeerde lijst. In het detail 'Appeler' en 'WhatsApp' als rustige knoppen, de volgende stap als de ene hoofdknop. Op de pc een zijbalk van 240 px, Clientes als tabel.",
    signature:
      "Le prix sur la photo: een effen Encre-kaartje met ronding 8, linksonder op de foto (rechtsonder op /ar), met een ring van 1,5 px zonder vervaging zodat de rand op elke foto houdt. Alleen in de catalogus, de nieuwste stuks op Accueil en de hoofdfoto van de productpagina. Nooit in panier, kassa of dashboard.",
    audience:
      "Ze ziet heldere foto's met op elke foto de prijs, dus ze hoeft niet in te tikken om te ontdekken dat iets 12 500 DA kost, het moment waarop een klant met een klein budget afhaakt. Het raster werkt zoals de marktapps die ze al kent.",
    avoids: [
      "Crème met terracotta: een koele grond met een zweem aubergine.",
      "Inter en Golos: Onest voor Latijn, Vazirmatn voor Arabisch.",
      "Een felle techblauwe kleur op alles: één zachte aubergine voor de hoofdactie.",
      "Een prijskaartje met een geponst gaatje: een gewoon kaartje.",
      "Hoofdletterlabels ('TOTAL', 'ARTICLES'): weg.",
      "Glas of blur op de tabbalk: effen Surface met een haarlijn.",
    ],
    risks: [
      "Foto eerst werkt alleen met gelijke foto's, en friperielots zijn stapels kleren. De gérante heeft een fotogids van één pagina nodig.",
      "Het raster laadt van de drie richtingen de meeste beelden op mobiele data. Niet gemeten.",
      "Aubergine kan bij sommigen als duur lezen. Een associatie, niet getest met klanten.",
      "De val van cijfers en U+202F van Vazirmatn naar Onest hangt af van de volgorde in de lettertypestapel. Op deze pagina werkt het zo, in de winkel opnieuw controleren.",
      "Nieuwe tekst nodig (kop voor de nieuwste stuks op Accueil), het Arabisch moet van een vertaler komen.",
    ],
  },
  {
    id: "3",
    slug: "etage",
    name: "Deuxième étage",
    oneLine:
      "De winkel als plek waar je naartoe gaat: een mimosategel met het cijfer 2 staat bij elk moment dat naar de echte winkel op de tweede verdieping leidt.",
    idea:
      "BEH is de winkel van één vrouw op de tweede verdieping van een winkelcentrum, en afhalen is de gratis standaard, dus veel klanten komen toch langs. Vertrouwen komt van de plek: La boutique is een hoofdtab, de home zet het adres bovenaan, afhalen staat eerst in de kassa. Bladgroen met een kleine mimosategel. Noto Kufi Arabic voor beide schriften, een vlakke letter van een uithangbord.",
    palette: [
      { name: "Chaux", hex: "#F4F8F5", role: "Grond en tekst op groene knoppen, bijna wit met een zweem groen." },
      { name: "Chaux ombrée", hex: "#E2EAE3", role: "Gegroepeerde rijen, onderbladen, velden, pilletje van de gekozen tab, zijbalk op de pc." },
      { name: "Encre", hex: "#132219", role: "Alle tekst en prijzen, het cijfer op de tegel, de vulling van 'En attente'." },
      { name: "Pierre", hex: "#475B50", role: "Tweede tekst, niet-gekozen tabs, 'le lot'." },
      { name: "Ligne", hex: "#68796F", role: "Randen van velden, chips en keuzerijen." },
      { name: "Vert feuille", hex: "#22683B", role: "De ene actiekleur: hoofdknop, links, gekozen tab, focusring. Nooit een status." },
      { name: "Mimosa", hex: "#F4C947", role: "Alleen de tegel, met een rand #7A5A00." },
      { name: "Bleu fait", hex: "#23588A", role: "Status klaar ('Retirée', 'Livrée') op #D9EAFC, met vinkje. Groen is al van het merk." },
      { name: "Rouge", hex: "#B0261C", role: "Alleen voor een fout in een veld." },
    ],
    pairs: [
      { fg: "#132219", bg: "#F4F8F5", use: "tekst op de grond", need: 4.5 },
      { fg: "#475B50", bg: "#E2EAE3", use: "tweede tekst in een rij", need: 4.5 },
      { fg: "#F4F8F5", bg: "#22683B", use: "tekst op de hoofdknop", need: 4.5 },
      { fg: "#22683B", bg: "#E2EAE3", use: "gekozen tab op het pilletje", need: 4.5 },
      { fg: "#132219", bg: "#F4C947", use: "cijfer 2 op de tegel", need: 4.5 },
      { fg: "#7A5A00", bg: "#F4F8F5", use: "rand van de tegel", need: 3 },
      { fg: "#68796F", bg: "#F4F8F5", use: "rand van een veld", need: 3 },
      { fg: "#F4F8F5", bg: "#132219", use: "chip 'En attente'", need: 4.5 },
      { fg: "#23588A", bg: "#D9EAFC", use: "chip 'Retirée'", need: 4.5 },
      { fg: "#B0261C", bg: "#F4F8F5", use: "fouttekst onder een veld", need: 4.5 },
    ],
    latin: {
      family: "Noto Kufi Arabic (Latijns deel)",
      weights: "400 en 700",
      why: "Eén familie voor beide schriften. Het Latijn lijkt op Noto Sans met ruimere spatiëring: de rustigste van de drie, het minst eigen.",
    },
    arabic: {
      family: "Noto Kufi Arabic",
      weights: "400 en 700",
      why: "Geometrische Kufi met een vlakke basislijn en de hoogste alef van de lijst. Op /ar is het Arabisch een volle versie, geen vertaling onder een Franse merknaam.",
    },
    radii: "4 px gewichtlabel, 6 px tegel (8 px op 40 px), 8 px chips en velden, 12 px foto's en lijstgroepen, 16 px het ene echte kaartje (het bonnetje op de bevestiging), 24 px onderbladen, pil voor de hoofdknop.",
    layout:
      "Kop van 56 px met BEH (naar Accueil) en de taalknop. Tabbalk onderin: Friperie, Prêt-à-porter, La boutique, Panier. De home begint met de winkel: de tegel van 40 px naast '2e étage', het winkelcentrum en de stad, dan de twee gammes als rijen. Beide catalogi als lijst met een foto van 88 px, de prijs aan het einde. De lichtste catalogus van de drie op data.",
    dashboard:
      "Tabbalk Commandes, Clientes, Produits, Chiffres. 'En attente' bovenaan, want die klanten moet ze bellen. In elke rij de manier als woord: 'Retrait' met een tegel van 24 px, of 'Livraison' met een vrachtwagen. Op de pc een zijbalk van 240 px in Chaux ombrée.",
    signature:
      "De verdiepingstegel: een vierkant in mimosa met een rand van 1,5 px en het cijfer 2 in Encre. Alleen waar de echte winkel telt, en altijd naast woorden: het winkelblok op de home, de keuze 'Retrait en boutique' in de kassa, de afhaaltermijn op de bevestiging, stap 2 van de routebeschrijving en 'Retrait' in het dashboard. Niet in de kop, de zijbalk of het PWA-icoon.",
    audience:
      "Het zegt haar dat de winkel echt en dichtbij is: een zaak op de tweede verdieping waar ze kan passen, voelen en contant betalen. De home zegt waar de winkel is voor hij verkoopt. Niets leest als luxe. De lijsten met kleine foto's houden het dataverbruik laag.",
    avoids: [
      "Crème met terracotta: een groen getinte grond en een kleine mimosategel.",
      "Inter: Noto Kufi Arabic voor beide schriften.",
      "Blauw met geel zoals La pesée: bladgroen als actiekleur.",
      "Een logo in een gekleurd vierkant op elke pagina: de tegel staat alleen naast woorden over de winkel.",
      "Oriëntalistische clichés: geen bogen, lantaarns, zellige of kalligrafie.",
      "Rood buiten een formulierveld: het algemene foutscherm is Encre-tekst met een belknop.",
    ],
    risks: [
      "Groen met wit kan in Algerije als vaderlands of als overheid lezen. Een associatie, niet getest.",
      "Klaar in blauw is ongewoon. Vinkje en woord dragen het, maar wie groen gewoon is kan even twijfelen.",
      "Het Latijn is het meest neutraal. Wil de klant meer karakter op /fr, dan kan Onest voor het Latijn, met overlap met Vitrine.",
      "Kufi in lange Arabische juridische teksten kan vermoeien. Niet getest op een echte telefoon.",
      "De signatuur hangt aan de tweede verdieping. Een verhuis betekent het cijfer en de tekst wijzigen, wat goedkoop is omdat de tegel CSS-tekst is.",
      "De ontwerptekst noemde de notitie 'Venez essayer, toucher, choisir'. Dat drietal staat in de audit als te herschrijven.",
    ],
  },
];
