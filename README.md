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
- Une seule application pour la vitrine (`/fr`, `/ar`) et l'administration (`/admin`, en français)

Aucun service tiers ne reçoit de données personnelles (pas de Google Analytics, Sentry, etc.). Voir `.claude/skills/dz-ecommerce/SKILL.md` pour le cadre légal (lois 18-05 et 18-07).

## Wilayas et communes : des données, pas du schéma

L'Algérie compte 69 wilayas depuis la loi n° 26-06 du 4 avril 2026 (JO n° 25 du 5 avril 2026) ; les numéros 59 à 69 ont été fixés par le décret présidentiel n° 26-206 du 25 mai 2026 (JO n° 40) : 59 Aflou, 60 Barika, 61 El Kantara, 62 Bir El Ater, 63 El Aricha, 64 Ksar Chellala, 65 Aïn Oussera, 66 Messaad, 67 Ksar El Boukhari, 68 Bou Saâda, 69 El Abiodh Sidi Cheikh. Les codes 49 à 58 restent les dix wilayas créées en 2019 (loi 19-12).

Le découpage vit donc dans deux tables, `wilaya` (code sur deux caractères, nom fr, nom ar, `active`, `yalidine_id`) et `commune` (code de commune à cinq chiffres — le code de la wilaya suivi d'un rang sur trois chiffres, par exemple `16001` Alger Centre ; ce n'est pas le code postal officiel —, `wilaya_code`, nom fr, nom ar, `active`, `yalidine_id`). Les deux colonnes `yalidine_id` sont des entiers pouvant valoir `NULL`, ajoutés par la migration `0002`, chacune avec un index unique qui tolère `NULL` (PostgreSQL considère deux `NULL` comme distincts dans un index unique, donc les 69 + 1541 lignes peuvent rester vides côte à côte avant la première synchronisation). `shipping_rate.wilaya_code`, `order.wilaya_code` et `customer.wilaya_code` sont des clés étrangères vers `wilaya.code` (`on delete restrict` : on ne supprime jamais silencieusement une commande ou un tarif). Il n'y a plus aucune contrainte `CHECK` sur les codes de wilaya. `order.commune` et `customer.commune` restent des colonnes de texte : elles gardent le nom choisi par le client au moment de la commande, même si la commune est renommée ou rattachée ailleurs plus tard.

La raison est simple : un découpage administratif change, et celui de l'Algérie a changé deux fois depuis 2019. Écrit dans une contrainte de schéma, chaque réforme devient une migration à écrire, à relire et à déployer ; écrit dans une table, c'est une mise à jour de données.

Le fichier `src/db/data/dz-geo.json` (versionné, généré hors ligne par `scripts/build-dz-snapshot.ts` à partir du paquet `algerian-geo`) sert d'amorçage : `npm run db:seed` le charge dans les deux tables, et `src/lib/dz/wilaya.ts` s'en sert pour l'affichage et la validation. Le paquet `algerian-geo`, lui, n'est plus jamais lu à l'exécution.

### Yalidine : la synchronisation de la géographie existe, le reste non

`npm run sync:dz` (`scripts/sync-dz.ts`, phase 4) rafraîchit les tables `wilaya` et `commune` depuis les listes `/wilayas` et `/communes` de Yalidine. C'est **tout** ce qui existe de l'intégration : pas de création de colis, pas d'étiquette, pas de suivi automatique, pas de module `src/lib/shipping/`. Le numéro de suivi `order.yalidine_tracking` n'est saisi par aucun écran aujourd'hui : la colonne existe, l'écran reste à faire.

Ce que le script fait, et ce qu'il ne fera jamais :

- **Il lit, il n'écrit pas chez le transporteur.** Deux requêtes `GET` paginées, et aucun `POST`, `PATCH` ou `DELETE` dans le fichier. Aucune donnée personnelle ne sort : les seuls octets envoyés sont les deux en-têtes d'authentification et la pagination.
- **Il ne touche jamais `shipping_rate.active`.** Que Yalidine desserve une wilaya ne signifie pas que la gérante en connaît le tarif ; 68 des 69 tarifs sont encore les valeurs provisoires du seed. L'ouverture commerciale reste sa décision — aujourd'hui une mise à jour en base, aucun écran ne l'expose encore.
- Il écrit `yalidine_id`, `name_fr` et les drapeaux de couverture `commune.active` et `wilaya.active`. Après une synchronisation, `wilaya.active` veut dire « Yalidine dessert cette wilaya **et** elle a au moins une commune à proposer » — deux faits, aucun choix commercial. Le tunnel de commande exige toujours les deux drapeaux.
- Il **ajoute** les communes que Yalidine dessert et que nous n'avons pas ; il n'ajoute **jamais** une wilaya. Le code de commune est une référence locale (code de wilaya + rang, jamais le code postal) sur laquelle rien de logistique ne fait de jointure, tandis qu'un code de wilaya est le découpage officiel : il ne s'invente pas depuis un identifiant transporteur. Une wilaya envoyée par Yalidine et inconnue chez nous est signalée, pas insérée.
- **L'autre moitié de cet ajout : il ferme l'ancienne ligne.** Une commune de chez nous qu'aucune ligne Yalidine ne reconnaît est presque toujours celle que le script vient de réinsérer sous sa wilaya actuelle (l'instantané la classe encore sous son parent d'avant 2019 : In Guezzam sous Tamanrasset). Laissée active, la même commune serait proposée deux fois au tunnel, dont une sous un code de wilaya que Yalidine refuserait. Elle passe donc à `active = false` — jamais supprimée, `order.commune` étant une copie du nom, l'historique ne bouge pas. Cette fermeture est **sautée** si la liste reçue paraît tronquée : les lignes sont seulement signalées.
- **Un rattachement qui change est signalé, jamais appliqué tout seul.** Si Yalidine classe désormais une commune déjà adoptée sous une autre wilaya, la ligne n'est pas déplacée : `commune.code` est préfixé du code de wilaya, et la déplacer casserait cette règle. Le cas est imprimé parmi les correspondances ambiguës, rien n'est écrit pour cette commune, et la correction se fait à la main. Symétriquement, une wilaya de chez nous que Yalidine ne renvoie pas est listée — et fermée si elle n'a plus aucune commune à proposer, une wilaya ouverte sans commune étant une destination que la cliente choisit sans pouvoir terminer sa commande.
- `--dry-run` interroge Yalidine, affiche chaque changement et n'écrit rien. C'est la façon sûre de faire un premier essai.
- Une réponse non-200 arrête tout avec un message lisible (un 401 renvoie aux deux variables, un 429 affiche les quotas restants) et **sans aucune nouvelle tentative** : un 401 ne se corrige pas tout seul, et insister après un 429 est le meilleur moyen de faire suspendre une clé.

Le modèle de clés est tranché : **l'identifiant propre à Yalidine est la clé de tout ce qui touche à la livraison**, stocké dans `wilaya.yalidine_id` et `commune.yalidine_id` (migration `0002`), et `commune.code` reste à côté comme simple référence administrative sur laquelle rien de logistique ne fait de jointure. Deux colonnes côte à côte, pas de table de correspondance, pas de rapprochement — donc pas de communes en double. L'upsert se fait sur l'identifiant Yalidine ; le rapprochement par `code` (et, pour une commune, par nom sans accents) n'a lieu qu'au **premier** passage, tant que `yalidine_id` vaut `NULL`.

**Le script n'a encore jamais tourné : il n'y a pas d'identifiants Yalidine sur cette machine.** Sans `YALIDINE_API_ID` et `YALIDINE_API_TOKEN` il s'arrête avec un code de sortie non nul et un message qui nomme les deux variables, dit où les mettre (`.env.local`) et rappelle qu'il ne lit que de la géographie. Les adresses et les noms d'en-têtes utilisés (`https://api.yalidine.app/v1`, `X-API-ID`, `X-API-TOKEN`) sont repris du SDK communautaire non officiel publié sur npm, la documentation de Yalidine étant derrière un compte : c'est une hypothèse documentée en tête de `scripts/sync-dz.ts`, pas une certitude, et le premier passage réel en fera l'épreuve.

### Limite connue, et ce qui la corrige

Les 1541 communes de l'instantané viennent d'`algerian-geo`, dont le rattachement commune → wilaya suit encore le découpage à 48 wilayas d'avant 2019. Les wilayas 49 à 69 n'ont donc aucune commune dans le fichier, et le seed les insère avec `active = false` : une wilaya sans commune ne peut pas être proposée au tunnel de commande, qui n'affiche que les wilayas actives disposant d'un tarif.

**Lancer `npm run sync:dz` est ce qui corrige ce rattachement** — les 21 wilayas sans liste de communes en reçoivent une, et les noms français sans accents deviennent les orthographes que Yalidine accepte, celles sans lesquelles une étiquette est refusée. La limite est donc réelle aujourd'hui pour une seule raison : il manque les identifiants d'accès, pas le code.

Une nuance à connaître : **Yalidine ne fournit aucun nom arabe.** Ses listes ne portent qu'un champ `name`, en français. La synchronisation rafraîchit donc `name_fr` et laisse `name_ar` tel quel plutôt que d'écrire du français par-dessus de l'arabe ; une commune nouvellement ajoutée reçoit son nom français dans les deux colonnes, faute de mieux (`name_ar` est `NOT NULL`), ce qui est un moindre mal comparé à une wilaya où l'on ne peut pas commander du tout.

## Prérequis

- Node.js 24 et npm 11
- Rien d'autre : PostgreSQL est fourni en local par `embedded-postgres` (dépendance de développement)

## Installation locale

Dans l'ordre :

1. `cp .env.example .env.local` (sous Windows : copier le fichier), puis renseigner `DATABASE_URL=postgres://beh:beh@localhost:5432/beh` et `NEXT_PUBLIC_SITE_URL=http://localhost:3210` (valeurs locales indiquées en commentaire dans le fichier).
2. `npm install`
3. `npm run db:local` dans un terminal séparé, à laisser tourner. Démarre un PostgreSQL embarqué sur l'URL de `DATABASE_URL`, données dans `.pgdata/` (ignoré par git).
4. `npm run db:migrate` pour créer les tables.
5. `npm run db:seed` : les 69 wilayas et les 1541 communes de `src/db/data/dz-geo.json`, puis 6 lots, 12 pièces avec variantes et les tarifs de livraison (prix provisoires) des 69 wilayas, dont seule celle d'Alger est activée à la vente. Le seed affiche un avertissement sur les wilayas laissées inactives et sur la livraison limitée à Alger (voir « Limite connue » plus haut).
6. `npm run dev`
7. Ouvrir http://localhost:3210/fr puis http://localhost:3210/ar (affichage de droite à gauche).

`.env.local`, `.pgdata/` et `storage/` ne sont jamais commités.

Pour utiliser `/admin`, il faut trois variables de plus. `npm run admin:password` les génère et les **affiche** ; il n'écrit dans aucun fichier et ne conserve nulle part le mot de passe en clair, donc notez-le dans votre gestionnaire de mots de passe au moment où il s'affiche. Collez les trois lignes dans `.env.local`, sans guillemets, puis redémarrez le serveur.

| Variable | Rôle |
|---|---|
| `AUTH_SECRET` | Signe le cookie de session de l'administration. En changer déconnecte la session en cours |
| `ADMIN_USERNAME` | L'identifiant du compte unique de la gérante |
| `ADMIN_PASSWORD_HASH` | `scrypt.<N>.<r>.<p>.<sel>.<empreinte>`. Le mot de passe en clair n'est stocké nulle part |
| `AUTH_URL` | **À renseigner en production** : l'origine publique de l'administration, par exemple `https://boutique.example.dz`. Elle fixe la liste des redirections autorisées d'Auth.js et détermine l'attribut `Secure` du cookie. Laissée vide, le cookie reste `Secure` (on échoue du côté sûr) |
| `YALIDINE_API_ID`, `YALIDINE_API_TOKEN` | Uniquement pour `npm run sync:dz`, en lecture seule (voir plus haut). Absents de cette machine |

La boutique publique tourne parfaitement sans les variables d'administration : `/admin` affiche alors simplement qu'il n'est pas configuré. Les photos téléversées vont dans `storage/products/`, créé au besoin et ignoré par git — pensez-y au moment de la sauvegarde et du déploiement, puisque ce dossier fait partie des données et non du code.

## Scripts npm

| Script | Rôle |
|---|---|
| `npm run dev` | Serveur de développement (Turbopack) |
| `npm run build` | Build de production |
| `npm run start` | Serveur de production après build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run check:csv` | Assertions du générateur CSV (`src/lib/admin/csv.ts`) : BOM UTF-8, séparateur `;`, CRLF, guillemets doublés et neutralisation des formules. Aucune base ni serveur nécessaire ; un code de sortie non nul signale une régression de l'export clientes |
| `npm run db:local` | PostgreSQL embarqué pour le développement |
| `npm run db:generate` | Génère une migration SQL à partir du schéma Drizzle |
| `npm run db:migrate` | Applique les migrations |
| `npm run db:seed` | Remplit la base avec les données de démonstration |
| `npm run db:studio` | Drizzle Studio (interface web sur la base) |
| `npm run admin:password` | Génère et **affiche** `AUTH_SECRET`, `ADMIN_USERNAME` et `ADMIN_PASSWORD_HASH` à coller dans `.env.local`. N'écrit aucun fichier et ne conserve nulle part le mot de passe en clair |
| `npm run sync:dz` | Rafraîchit `wilaya` et `commune` depuis Yalidine (lecture seule). `-- --dry-run` n'écrit rien, `-- --help` explique. Nécessite `YALIDINE_API_ID` et `YALIDINE_API_TOKEN`, absents de cette machine : sans eux le script s'arrête proprement, avec un code de sortie non nul |

## Structure du projet

```
messages/            fr.json, ar.json : toutes les chaînes de l'interface
src/app/(store)/[locale]/   vitrine (layout racine, <html lang dir>)
src/app/(admin)/admin/      administration (hors [locale], français) : commandes, leads, produits, chiffres
src/app/(admin-login)/      page de connexion, dans son propre layout racine
src/app/(media)/media/products/[file]/  sert une photo téléversée depuis storage/ (jamais depuis public/)
src/lib/admin/       côté serveur de l'administration : auth, mots de passe, commandes et stock,
                     clientes et export CSV, produits, slugs, téléversements, chiffres
src/components/admin/  interface de l'administration : coquille, commandes, clientes, produits
storage/products/    photos téléversées par la gérante (hors public/, ignoré par git)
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
drizzle/             migrations SQL générées : 0000_init, 0001_order_counter,
                     0002_wilaya_commune_yalidine_id
scripts/             db-local.ts, migrate.ts, admin-password.ts, sync-dz.ts,
                     build-dz-snapshot.ts (outil hors ligne)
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
- Le stock est vérifié à la commande mais **n'est décrémenté qu'à la confirmation**, par la gérante depuis l'administration, et rendu si la commande est annulée après ce point. Une commande `pending` ne réserve rien : voir « L'administration » plus bas pour la raison.
- Chaque page de l'administration appelle `requireAdmin()` dans la page elle-même, pas seulement dans le layout, et chaque action serveur l'appelle en première instruction — une action serveur est une adresse HTTP publique.
- Aucune bibliothèque d'images côté serveur : les photos sont réduites dans le navigateur avant l'envoi, et stockées dans `storage/`, hors de `public/`.
- La livraison n'est proposée que là où **les deux drapeaux** sont levés : `wilaya.active` (« nous avons la liste des communes ») et `shipping_rate.active` (« nous vendons la livraison ici, à un tarif que nous assumons »). `listDeliverableWilayas()` et `placeOrder` exigent les deux. Un seed neuf n'active que **Alger (16)** : les 68 autres tarifs sont provisoires, et une commande de Tamanrasset à un prix inventé se paierait sur la marge de la gérante. Ouvrir une wilaya est aujourd'hui une mise à jour en base (`shipping_rate.active`) : aucun écran de l'administration ne l'expose encore, et `sync:dz` n'y touche jamais. Le seed ne fixe `active` qu'à l'insertion et ne modifie jamais une ligne existante : une base de développement déjà remplie garde ses valeurs.
- La case de consentement commercial n'est jamais précochée et la commande passe sans elle ; au tunnel le consentement ne peut être qu'accordé, jamais retiré (loi 18-05). Le retrait se fait depuis `/admin/leads`, d'un bouton sur la fiche de la cliente : il remet `marketing_consent` à `false` **et** efface `marketing_consent_at`, pour qu'aucune ligne de l'export ne porte à la fois « non » et une date de consentement (loi 18-07).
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

## L'administration

`/admin` vit hors de `[locale]`, dans son propre layout racine, et n'est qu'en français. Toutes ses pages sont `noindex`, en une seule colonne, avec des cibles de touche d'au moins 44 px : la gérante s'en sert depuis son téléphone, debout dans la boutique. Chaque page appelle `requireAdmin()` en première ligne — pas seulement le layout —, et chaque action serveur fait de même avant même de lire ses arguments, parce qu'une action serveur est une adresse HTTP publique que le layout ne protège pas.

| Route | Contenu |
|---|---|
| `/admin/login` | Connexion : un seul compte, pas d'inscription. Une limitation de tentatives freine les essais répétés |
| `/admin` | Le tableau des commandes, les `pending` d'abord : un lien `tel:` et un lien WhatsApp par commande, les changements de statut autorisés, et l'avertissement quand deux commandes en attente veulent la même pièce |
| `/admin/leads` | Les clientes : nom, téléphone, nombre de commandes, total dépensé, dernier contact, consentement (accordé ou retiré d'un bouton). Recherche par nom ou téléphone, filtre par consentement, export CSV |
| `/admin/produits` | Le catalogue : les deux genres, avec image, nom, prix, badge de genre, `active` et — pour une pièce — le stock total. Recherche par nom, filtre par genre, `active` basculable depuis la liste |
| `/admin/produits/nouveau/lot` | Formulaire d'un lot friperie : poids, public, prix, textes fr et ar, photos. Ni taille, ni couleur, ni stock |
| `/admin/produits/nouveau/piece` | Formulaire d'une pièce : marque, catégorie, prix, textes fr et ar, photos, et l'éditeur de variantes taille × couleur × stock |
| `/admin/produits/[id]` | Modification : ouvre le formulaire correspondant au genre du produit. Le slug, lui, ne change plus jamais |
| `/admin/chiffres` | Cinq chiffres, pas six : commandes du mois, chiffre d'affaires du mois, commandes en attente, taux d'annulation, répartition retrait / livraison |

Deux règles de fond méritent d'être dites ici.

**Le stock bouge à la confirmation, et nulle part ailleurs.** Passer une commande ne touche pas `variant.stock_qty` : la décrémentation a lieu quand la gérante confirme, après son appel. Annuler depuis `confirmed`, `ready_for_pickup` ou `shipped` rend les unités ; annuler une commande `pending` ne rend rien, puisque rien n'avait été pris. La raison est concrète : la même robe est sur un portant à Bab Ezzouar et peut se vendre au comptoir sans que ce système l'apprenne, donc `stock_qty` est une estimation. Décrémenter dès `pending` ferait passer cette estimation pour une réservation — une cliente en magasin se verrait refuser une pièce physiquement présente, et chaque fausse commande en paiement à la livraison bloquerait du stock réel pendant des heures.

**Un produit se désactive, il ne se supprime pas.** Il n'y a pas de bouton de suppression, et l'interface dit pourquoi : un produit désactivé disparaît de la boutique et garde son historique de commandes.

**Les photos sont réduites dans le navigateur.** La gérante photographie les vêtements avec son téléphone : 3 à 8 Mo par image. Un composant client dessine le fichier choisi dans un `<canvas>`, plafonne le plus grand côté à environ 1600 px et exporte en JPEG avant l'envoi. C'est la raison pour laquelle **aucune bibliothèque d'images ne tourne côté serveur** (pas de `sharp`, et il ne faut pas en ajouter). Le serveur revalide malgré tout : taille plafonnée, types limités à JPEG, PNG et WebP, et vérification des **octets d'en-tête** plutôt que du type déclaré. Les fichiers sont écrits dans `storage/products/` — **hors de `public/`**, et ignoré par git — sous un nom généré, jamais celui du fichier d'origine, puis servis par notre propre route `/media/products/<fichier>`, qui refuse tout ce qui n'est pas un nom de fichier généré.

**Le consentement commercial est une limite légale, pas un détail d'interface.** La loi 18-05 interdit la prospection électronique sans consentement exprès préalable, donc une cliente sans consentement porte sur `/admin/leads` un badge écrit en clair, à côté de son nom, disant que les messages commerciaux ne sont pas autorisés — pas une icône grise discrète — accompagné d'une ligne qui rappelle que c'est la loi et non une limite technique. L'export CSV suit le filtre affiché : exporter « consentement donné » produit exactement le fichier utilisable pour de la prospection, et l'interface le dit à côté du bouton. Et parce qu'un fichier « utilisable pour de la prospection » n'a de sens que s'il peut redevenir faux, la fiche porte un bouton qui retire le consentement : la loi 18-07 donne ce droit à la cliente, le tunnel de commande ne peut que l'accorder, et sans ce bouton l'honorer aurait demandé du SQL. Le total dépensé compte les commandes qui ne sont ni `pending` ni `cancelled` — la même population que le chiffre d'affaires de `/admin/chiffres`, pour que les deux écrans ne puissent pas se contredire.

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
| 4 | Administration `/admin` : connexion Auth.js (un seul compte gérante, pas d'inscription), tableau des commandes avec mouvement de stock à la confirmation, clientes et export CSV, produits avec deux formulaires et photos réduites dans le navigateur, cinq chiffres, migration `0002` et `npm run sync:dz` | Terminée |
| 5 | PWA et notifications push | À faire |
| 6 | Pages légales (CGV, retours, confidentialité), déploiement | À faire |

### Deux manques qui ne sont rattachés à aucune phase

Ils ne relevaient pas du périmètre de la phase 4 et n'ont donc pas d'écran. Ce sont, aujourd'hui, des mises à jour en base :

| Ce qu'il faut faire | Comment ça se fait aujourd'hui |
|---|---|
| Ouvrir une wilaya à la livraison, ou changer un tarif | `update shipping_rate set active = true, ... where wilaya_code = '...'` ; `wilaya.active` n'est écrit que par `npm run sync:dz` |
| Noter le numéro de suivi d'un colis | `update "order" set yalidine_tracking = '...' where order_number = '...'` |

De l'intégration Yalidine, seule la synchronisation de la géographie est faite (`npm run sync:dz`, phase 4, décrite plus haut). La création de colis, les étiquettes et le suivi automatique ne sont rattachés à aucune phase : `order.yalidine_tracking` n'est saisi par aucun écran aujourd'hui (la colonne existe, l'écran reste à faire), et le point relais (stopdesk) n'est pas proposé, la table `order` n'ayant pas de colonne pour le distinguer. La boutique ouvre avec le retrait en magasin et la livraison vers Alger (16) seule — la seule ligne `shipping_rate` active après un seed neuf. Les wilayas 49 à 69 resteront inactives jusqu'au jour où `sync:dz` pourra effectivement tourner, ce qui suppose des identifiants Yalidine.

La documentation de déploiement (hébergement en Algérie, domaine `.com.dz`, base de données, sauvegardes) sera ajoutée en phase 6.
