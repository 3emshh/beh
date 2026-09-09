# Boutique d'Élégance Hollandaise (BEH)

Site vitrine et boutique en ligne de Boutique d'Élégance Hollandaise, magasin de vêtements au 2e étage du Centre commercial Mohammed Yamoul, Bab Ezzouar, Alger. Le site donne à la boutique la vitrine que le centre commercial ne lui offre pas. Retrait en magasin par défaut, livraison en option payante, paiement à la livraison.

Deux lignes de vente :

- **Friperie** : vêtements de seconde main vendus au kilo, en lots de 3, 5 ou 10 kg (femme, homme, mixte, enfant). Pas de tailles, pas de pièces à l'unité.
- **Prêt-à-porter** : vêtements neufs vendus à la pièce, avec taille et couleur.

## Stack

- Next.js 15 (App Router, TypeScript), Tailwind CSS v4 — le projet reste sur la 15, le passage à la 16 n'est pas prévu
- PostgreSQL avec Drizzle ORM (driver postgres-js)
- next-intl : français (défaut) et arabe avec RTL complet
- zod pour la validation, web-push pour les notifications (phase 5)
- Découpage administratif algérien (69 wilayas, 1541 communes) livré en instantané versionné `src/db/data/dz-geo.json` et chargé dans les tables `wilaya` et `commune`
- Une seule application pour la vitrine (`/fr`, `/ar`) et l'administration (`/admin`, phase 4)

Aucun service tiers ne reçoit de données personnelles (pas de Google Analytics, Sentry, etc.). Voir `.claude/skills/dz-ecommerce/SKILL.md` pour le cadre légal (lois 18-05 et 18-07).

## Wilayas et communes : des données, pas du schéma

L'Algérie compte 69 wilayas depuis la loi n° 26-06 du 4 avril 2026 (JO n° 25 du 5 avril 2026) ; les numéros 59 à 69 ont été fixés par le décret présidentiel n° 26-206 du 25 mai 2026 (JO n° 40) : 59 Aflou, 60 Barika, 61 El Kantara, 62 Bir El Ater, 63 El Aricha, 64 Ksar Chellala, 65 Aïn Oussera, 66 Messaad, 67 Ksar El Boukhari, 68 Bou Saâda, 69 El Abiodh Sidi Cheikh. Les codes 49 à 58 restent les dix wilayas créées en 2019 (loi 19-12).

Le découpage vit donc dans deux tables, `wilaya` (code sur deux caractères, nom fr, nom ar, `active`) et `commune` (code de commune à cinq chiffres — le code de la wilaya suivi d'un rang sur trois chiffres, par exemple `16001` Alger Centre ; ce n'est pas le code postal officiel —, `wilaya_code`, nom fr, nom ar, `active`). `shipping_rate.wilaya_code`, `order.wilaya_code` et `customer.wilaya_code` sont des clés étrangères vers `wilaya.code` (`on delete restrict` : on ne supprime jamais silencieusement une commande ou un tarif). Il n'y a plus aucune contrainte `CHECK` sur les codes de wilaya. `order.commune` et `customer.commune` restent des colonnes de texte : elles gardent le nom choisi par le client au moment de la commande, même si la commune est renommée ou rattachée ailleurs plus tard.

La raison est simple : un découpage administratif change, et celui de l'Algérie a changé deux fois depuis 2019. Écrit dans une contrainte de schéma, chaque réforme devient une migration à écrire, à relire et à déployer ; écrit dans une table, c'est une mise à jour de données.

Le fichier `src/db/data/dz-geo.json` (versionné, généré hors ligne par `scripts/build-dz-snapshot.ts` à partir du paquet `algerian-geo`) sert d'amorçage : `npm run db:seed` le charge dans les deux tables, et `src/lib/dz/wilaya.ts` s'en sert pour l'affichage et la validation. Le paquet `algerian-geo`, lui, n'est plus jamais lu à l'exécution.

### Yalidine : décidé, pas encore construit

Le transporteur prévu est Yalidine, et l'intégration **n'existe pas** dans le code : aucun appel à Yalidine, pas de script `sync:dz`, pas de module `src/lib/shipping/`, pas de colonne d'identifiant transporteur. La phase 3 l'a volontairement écartée — la boutique ouvre avec le retrait en magasin et la livraison vers les 48 wilayas qui disposent d'une liste de communes dans l'instantané (les wilayas 49 à 69 restent inactives), aux tarifs de démarrage du seed que la gérante doit relire avant l'ouverture.

Le point qui restait ouvert est en revanche tranché : le jour où l'intégration arrive, **l'identifiant propre à Yalidine devient la clé de tout ce qui touche à la livraison**, et `commune.code` reste à côté comme simple référence administrative sur laquelle rien ne fait de jointure. Deux colonnes côte à côte, pas de table de correspondance, pas de rapprochement — donc pas de communes en double. `sync:dz` sera écrit sur cette base : upsert sur l'identifiant Yalidine, noms et couverture rafraîchis depuis ses listes, codes administratifs laissés tels quels.

### Limite connue

Les 1541 communes de l'instantané viennent d'`algerian-geo`, dont le rattachement commune → wilaya suit encore le découpage à 48 wilayas d'avant 2019. Les wilayas 49 à 69 n'ont donc aucune commune dans le fichier, et le seed les insère avec `active = false` : une wilaya sans commune ne peut pas être proposée au tunnel de commande, qui n'affiche que les wilayas actives disposant d'un tarif. Seul `sync:dz` corrigera ce rattachement, et il n'est pas construit : la limite est donc bien réelle aujourd'hui, et ces wilayas ne seront ouvertes à la livraison qu'après.

## Prérequis

- Node.js 24 et npm 11
- Rien d'autre : PostgreSQL est fourni en local par `embedded-postgres` (dépendance de développement)

## Installation locale

Dans l'ordre :

1. `cp .env.example .env.local` (sous Windows : copier le fichier), puis renseigner `DATABASE_URL=postgres://beh:beh@localhost:5432/beh` et `NEXT_PUBLIC_SITE_URL=http://localhost:3000` (valeurs locales indiquées en commentaire dans le fichier).
2. `npm install`
3. `npm run db:local` dans un terminal séparé, à laisser tourner. Démarre un PostgreSQL embarqué sur l'URL de `DATABASE_URL`, données dans `.pgdata/` (ignoré par git).
4. `npm run db:migrate` pour créer les tables.
5. `npm run db:seed` : les 69 wilayas et les 1541 communes de `src/db/data/dz-geo.json`, puis 6 lots, 12 pièces avec variantes et les tarifs de livraison (prix provisoires) des 69 wilayas. Le seed affiche un avertissement sur les wilayas laissées inactives (voir « Limite connue » plus haut).
6. `npm run dev`
7. Ouvrir http://localhost:3000/fr puis http://localhost:3000/ar (affichage de droite à gauche).

`.env.local` et `.pgdata/` ne sont jamais commités.

## Scripts npm

| Script | Rôle |
|---|---|
| `npm run dev` | Serveur de développement (Turbopack) |
| `npm run build` | Build de production |
| `npm run start` | Serveur de production après build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:local` | PostgreSQL embarqué pour le développement |
| `npm run db:generate` | Génère une migration SQL à partir du schéma Drizzle |
| `npm run db:migrate` | Applique les migrations |
| `npm run db:seed` | Remplit la base avec les données de démonstration |
| `npm run db:studio` | Drizzle Studio (interface web sur la base) |

## Structure du projet

```
messages/            fr.json, ar.json : toutes les chaînes de l'interface
src/app/(store)/[locale]/   vitrine (layout racine, <html lang dir>)
src/app/(admin)/admin/      administration (phase 4, hors [locale], français)
src/components/      en-tête, pied de page, sélecteur de langue, cartes produit, filtres, images
src/components/cart/ panier côté client (localStorage, aucun état serveur)
src/components/checkout/  formulaire de commande (retrait/livraison, coordonnées, vérification)
src/components/order/     page de confirmation et accès à une commande par téléphone
src/lib/checkout/    schémas zod, actions serveur, calcul des montants, tarifs, lecture d'une commande
src/lib/catalog.ts   requêtes catalogue et fiche produit (serveur uniquement)
src/lib/display.ts   libellés catégorie / taille / couleur, repli sur la valeur brute
src/lib/cart/        types et stockage du panier (localStorage)
src/db/              schema.ts, enums.ts, index.ts, types.ts, seed.ts
src/db/data/         dz-geo.json : instantané des 69 wilayas et 1541 communes
src/i18n/            routing.ts, navigation.ts, request.ts
src/lib/money.ts     montants en centimes de DZD, formatDzd()
src/lib/dz/          wilaya.ts, phone.ts (helpers Algérie)
src/middleware.ts    préfixe de langue (exclut /admin, /api, fichiers statiques)
drizzle/             migrations SQL générées : 0000_init, 0001_order_counter
scripts/             db-local.ts, migrate.ts, build-dz-snapshot.ts (outil hors ligne)
public/images/       images produits (servies depuis notre origine)
.claude/skills/      règles métier (beh-domain) et contexte Algérie (dz-ecommerce)
```

Règles à connaître avant de modifier le code :

- Montants toujours en centimes entiers de DZD, jamais en flottant.
- Aucun texte en dur dans les composants : tout passe par `messages/*.json`.
- Classes Tailwind logiques uniquement (`ms-`, `pe-`, `text-start`), jamais `ml-`/`pr-`/`text-left`.
- « Boutique d'Élégance Hollandaise » est une indication d'origine : le nom reste en alphabet latin, y compris sur les pages arabes, dans un élément `dir="ltr" lang="fr"`, avec un sous-titre arabe en dessous plutôt qu'un nom traduit.
- Wilayas et communes se lisent en base (ou, pour l'affichage, dans l'instantané via `src/lib/dz/wilaya.ts`). Le paquet `algerian-geo` n'est plus lu à l'exécution : seul `scripts/build-dz-snapshot.ts` s'en sert.
- Le passage d'une commande de `pending` à `confirmed` est manuel, après appel téléphonique de la gérante.
- Les filtres du catalogue prêt-à-porter passent par l'URL (`?categorie=`, `?taille=`), lus côté serveur : ils fonctionnent sans JavaScript et un lien filtré reste partageable.
- Le panier vit uniquement dans le `localStorage` du visiteur (clé `beh.cart.v1`), avec le nom du produit dans les deux langues par ligne. Il ne quitte le navigateur qu'à la confirmation de la commande, sous la forme `{ productId, variantId, qty }` par ligne : les noms, les prix, le sous-total, la livraison et le total sont relus et recalculés en base. Un montant venu du navigateur n'est jamais utilisé comme prix. Le panier joint tout de même les montants qu'il affichait (`expectedUnitPriceDzd` par ligne, `expectedTotalDzd` pour la commande) : ils servent uniquement de comparaison. Si un prix a bougé entre le récapitulatif et la confirmation, la commande est refusée avec `errors.priceChanged` et les prix à jour sont renvoyés pour redessiner le récapitulatif — un montant ne change jamais en silence entre l'écran validé et la page de confirmation.
- Toute page qui interroge la base exporte `export const dynamic = "force-dynamic";` et n'exporte pas `generateStaticParams`, pour que `npm run build` n'ait jamais besoin d'une base démarrée.
- Le numéro de commande `BEH-AAAA-NNNN` est attribué par la table `order_counter` (une ligne par année), à l'intérieur de la transaction de création, en une seule instruction `INSERT ... ON CONFLICT ... RETURNING`. L'année est celle de l'horloge du serveur en `Africa/Algiers`.
- Une commande est toujours créée en `pending`, et le passage à `confirmed` reste manuel, après l'appel de la gérante. Aucune confirmation automatique, nulle part.
- Le nom de chaque article est figé dans `order_item` au moment de la commande, en français (`name_snapshot`) et en arabe (`name_snapshot_ar`, avec la taille et la couleur traduites), pour que la page gardée en capture d'écran reste lisible dans la langue de la cliente.
- Le stock est vérifié à la commande mais **n'est pas décrémenté** : savoir si une commande en attente doit réserver le stock est une décision de la gérante, encore ouverte.
- La livraison est proposée vers **les 48 wilayas actives disposant d'un tarif**, pas vers Alger seule : `listDeliverableWilayas()` ne filtre sur aucun code en particulier. Une commande peut donc arriver aujourd'hui de Tamanrasset, au tarif de démarrage du seed. **Question ouverte pour la gérante** : ouvrir tout le pays et relire les 48 tarifs avant l'ouverture, ou n'ouvrir qu'Alger au départ — auquel cas c'est une modification de données (désactiver les autres wilayas ou leurs lignes `shipping_rate`), pas de code.
- La case de consentement commercial n'est jamais précochée et la commande passe sans elle ; le consentement ne peut être qu'accordé au tunnel, jamais retiré (loi 18-05).
- Les dates passent par le formateur de next-intl, avec `timeZone: "Africa/Algiers"` fixé dans `src/i18n/request.ts` : une date rendue côté serveur et la même date rendue côté navigateur ne peuvent pas diverger.
- Une migration déjà commitée ne se modifie jamais : un changement de schéma est un nouveau fichier dans `drizzle/`.

## Routes publiques

Chaque route existe en `/fr/...` et en `/ar/...` : le préfixe de langue est toujours présent (`localePrefix: 'always'`).

| Route | Contenu |
|---|---|
| `/fr`, `/ar` | Accueil : les deux entrées friperie et prêt-à-porter, l'adresse de la boutique |
| `/fr/friperie` | Lots de seconde main au kilo (poids, public), du plus léger au plus lourd |
| `/fr/pret-a-porter` | Pièces neuves (marque, catégorie, tailles et couleurs), filtrables |
| `/fr/p/[slug]` | Fiche produit : un lot (poids, public, pas de variante) ou une pièce (marque, catégorie, taille × couleur, stock) |
| `/fr/panier` | Panier du visiteur, lu dans son navigateur (`noindex`) |
| `/fr/boutique` | Adresse au 2e étage, itinéraire depuis l'entrée du centre, horaires, contact, retrait en boutique et lien vers un plan externe |
| `/fr/commander` | Tunnel de commande : retrait ou livraison (retrait présélectionné), wilaya et commune avec le prix de livraison affiché dès le choix de la wilaya, coordonnées, case de consentement non cochée, vérification puis confirmation (`noindex`) |
| `/fr/commande` | Point d'entrée pour retrouver une commande : un seul champ, le numéro de commande. Aucune lecture en base, seule la forme du numéro est vérifiée, puis redirection vers la page ci-dessous, qui demande le téléphone (`noindex`) |
| `/fr/commande/[numero]` | Confirmation et suivi d'une commande : tout est visible d'un coup, pour une capture d'écran. Le numéro seul n'ouvre rien : il faut le cookie posé au moment de la commande ou le numéro de téléphone utilisé (`noindex`) |

La page `/fr/boutique` n'intègre aucune carte : un iframe ou des tuiles de carte transmettraient l'adresse IP du visiteur à un service étranger. Elle donne l'itinéraire écrit et un lien externe que le visiteur ouvre s'il le souhaite.

Toute autre adresse sous `/fr` ou `/ar` rend la page 404 traduite ; une URL sans préfixe de langue est redirigée vers la langue détectée — d'abord le cookie `NEXT_LOCALE` (posé par le sélecteur de langue), sinon l'en-tête `Accept-Language`, et à défaut le français.

## La commande, de bout en bout

Le tunnel suit l'ordre voulu par la cliente : retrait ou livraison (retrait présélectionné), puis wilaya et commune si c'est une livraison — avec le prix affiché dès le choix de la wilaya, jamais découvert à la fin —, puis prénom, nom, téléphone (numéro mobile algérien) et adresse le cas échéant, puis une case de consentement commercial séparée et non cochée, et enfin la vérification avant confirmation. Pas de compte, pas de mot de passe, pas d'adresse e-mail, aucun paiement en ligne : on paie en espèces à la réception ou en boutique.

À la création, le serveur relit tout en base (noms, prix, disponibilité, stock, tarif de livraison), recalcule les montants, attribue le numéro depuis `order_counter`, écrit la commande en `pending`, un `order_item` par ligne et un `order_event` `NULL → pending`. Une commande à retirer reçoit `pickup_deadline = created_at + 48 h` ; une commande à livrer garde ce champ vide et porte wilaya, commune et adresse. Les contraintes `CHECK` de la table `order` interdisent tout mélange des deux.

La page `/fr/commande/[numero]` est ce que la cliente garde : elle est faite pour tenir dans une capture d'écran, tout visible d'un coup, sans onglet ni volet à déplier — numéro, statut et rappel que la boutique appelle pour confirmer, lieu et date limite de retrait (ou adresse et frais de livraison), articles, sous-total, livraison, total, et le téléphone de la boutique.

Comme les numéros se suivent et se devinent, la page n'affiche rien sur le seul numéro. Deux entrées : le cookie `httpOnly` posé au moment de la commande, qui contient un jeton propre à chaque commande comparé à `order.lookup_token` ; ou le numéro de téléphone utilisé lors de la commande. Un seul message d'erreur générique couvre le mauvais numéro de commande et le mauvais téléphone — le site ne dit jamais si une commande existe — et une limitation de tentatives en mémoire, volontairement modeste et propre au processus (aucun service externe), freine les essais répétés.

## Avancement

| Phase | Contenu | État |
|---|---|---|
| 1 | Fondations : Next.js, Tailwind, next-intl fr/ar + RTL, schéma Drizzle, migrations, seed | Terminée |
| 2 | Vitrine publique : catalogues friperie et prêt-à-porter avec filtres, fiches produit, panier, page boutique | Terminée |
| 3 | Commande : tunnel `/commander`, numéro BEH-AAAA-NNNN (table `order_counter`, migration `0001`), retrait ou livraison, page de confirmation et de suivi `/commande/[numero]` | Terminée |
| 4 | Administration `/admin` : connexion Auth.js (identifiants, un seul compte gérante, pas d'inscription), leads, produits, chiffres | À faire |
| 5 | PWA et notifications push | À faire |
| 6 | Pages légales (CGV, retours, confidentialité), déploiement | À faire |

La phase 3 ne comprend **ni `npm run sync:dz` ni l'intégration Yalidine**, contrairement à ce que ce tableau annonçait : la cliente les a écartées. La boutique ouvre avec le retrait en magasin et la livraison vers les 48 wilayas qui ont des communes dans l'instantané, aux tarifs de démarrage de `shipping_rate` que la gérante doit relire avant l'ouverture, et rien dans le code n'appelle Yalidine. Ce chantier n'est rattaché à aucune phase pour l'instant ; la décision qui le conditionne est écrite plus haut (« Yalidine : décidé, pas encore construit »). Tant qu'il n'est pas fait, les wilayas 49 à 69 restent inactives, le point relais (stopdesk) n'est pas proposé — la table `order` n'a pas de colonne pour le distinguer — et le numéro de suivi `order.yalidine_tracking` sera saisi à la main depuis l'administration.

La documentation de déploiement (hébergement en Algérie, domaine `.com.dz`, base de données, sauvegardes) sera ajoutée en phase 6.
