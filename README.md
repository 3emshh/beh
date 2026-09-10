# Boutique d'Élégance Hollandaise (BEH)

Boutique de vêtements à Bab Ezzouar, Alger — 2e étage du Centre commercial Mohammed Yamoul.
Le site est la vitrine que le magasin n'a pas : on y commande, on retire en boutique ou on se
fait livrer, et on paie en espèces.

Deux gammes cohabitent :

- **Friperie** — seconde main vendue **au poids**, en lots de 3, 5 ou 10 kg. Pas de taille, pas
  de sélection pièce par pièce : un lot, un prix.
- **Prêt-à-porter** — pièces neuves vendues **à l'unité**, avec taille, couleur et stock.

Le site est bilingue **français** (par défaut) et **arabe** (RTL complet). L'administration,
elle, est en français uniquement : elle sert une seule personne, la gérante, qui travaille
depuis son téléphone.

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL via Drizzle ORM ·
next-intl · Auth.js v5 · web-push · sharp.

Aucun service tiers ne reçoit de données personnelles : pas de Google Analytics, pas de Sentry,
pas de carte intégrée, pas de police distante. Les polices sont téléchargées au build et
servies depuis notre propre domaine.

## Prérequis

- **Node.js 20.9 ou plus récent** (développé et testé sur Node 24) et npm.
- Rien d'autre. **Pas besoin de Docker ni d'un PostgreSQL installé** : `npm run db:local`
  démarre un PostgreSQL embarqué dans le projet.

> **`npm install` est long la première fois.** Il télécharge deux binaires natifs : **sharp**
> (redimensionnement des photos) et **PostgreSQL** (~110 Mo, livrés dans
> `node_modules/@embedded-postgres/`). Selon la connexion, comptez plusieurs minutes. C'est
> normal et cela n'arrive qu'une fois : ensuite le cache npm les ressert. Le premier
> `npm run db:local` n'a donc plus rien à télécharger — il initialise le dossier `.pgdata/`,
> l'affaire de quelques secondes.

> **Sous Windows, clonez dans un chemin court** — `C:\dev\beh` plutôt qu'un dossier enfoui
> dans `Documents`. Turbopack écrit dans `.next/` des fichiers aux noms très longs et s'arrête
> net au-delà de la limite de 260 caractères des chemins Windows.

## Installation locale

Dans l'ordre :

1. **Copier le fichier d'environnement** et le remplir :

   ```bash
   cp .env.example .env.local
   ```

   Dans `.env.local`, deux lignes suffisent pour démarrer ; les autres peuvent rester vides.
   Complétez celles-ci, qui sont livrées sans valeur :

   ```
   DATABASE_URL=postgres://beh:beh@localhost:5432/beh
   NEXT_PUBLIC_SITE_URL=http://localhost:3210
   ```

   `.env.local` n'est jamais commité.

2. **Installer les dépendances** :

   ```bash
   npm install
   ```

3. **Démarrer la base**, dans un **second terminal** qu'il faut laisser ouvert :

   ```bash
   npm run db:local
   ```

   Les données vivent dans `.pgdata/` (ignoré par git). Ctrl+C arrête proprement le serveur.

4. **Créer les tables** :

   ```bash
   npm run db:migrate
   ```

5. **Remplir la base** avec les données de démonstration :

   ```bash
   npm run db:seed
   ```

   69 wilayas, 1541 communes, 6 lots, 12 pièces avec leurs variantes, et les tarifs de
   livraison. **Seule Alger (16) est ouverte à la livraison** — voir « Points ouverts ».

6. **Lancer le site** :

   ```bash
   npm run dev
   ```

7. Ouvrir <http://localhost:3210/fr> puis <http://localhost:3210/ar> (affichage de droite à
   gauche).

Le projet est **fixé sur le port 3210**, pas 3000 : plusieurs projets Next tournent souvent en
même temps sur la même machine.

## Variables d'environnement

| Variable | À quoi elle sert | Obligatoire | Comment l'obtenir |
|---|---|---|---|
| `DATABASE_URL` | Connexion PostgreSQL. `npm run db:local` lit l'utilisateur, le mot de passe, le port et le nom de base dans cette URL. | Oui | En local : `postgres://beh:beh@localhost:5432/beh` |
| `NEXT_PUBLIC_SITE_URL` | Adresse publique du site (liens canoniques, hreflang, Open Graph). | Oui | En local : `http://localhost:3210` |
| `AUTH_SECRET` | Signe le cookie de session de l'administration. | Pour `/admin` | `npm run admin:password` |
| `ADMIN_USERNAME` | Identifiant du compte unique de l'administration. | Pour `/admin` | Vous le choisissez |
| `ADMIN_PASSWORD_HASH` | Empreinte scrypt du mot de passe. Le mot de passe en clair n'est jamais stocké. | Pour `/admin` | `npm run admin:password` |
| `AUTH_URL` | Adresse exacte du site en production. Fixe la liste des redirections autorisées et décide si le cookie d'administration est `Secure`. | En production | L'URL https du site |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Clé publique des notifications push (envoyée au navigateur). | Pour les notifications | `npm run push:keys` |
| `VAPID_PRIVATE_KEY` | Clé privée des notifications push. Ne quitte jamais le serveur. | Pour les notifications | `npm run push:keys` |
| `VAPID_SUBJECT` | Contact exigé par le protocole push, sous la forme `mailto:…`. | Pour les notifications | Une adresse de contact |
| `YALIDINE_API_ID` | Identifiant de l'API Yalidine, pour `npm run sync:dz`. | Non | Espace développeur Yalidine |
| `YALIDINE_API_TOKEN` | Jeton de l'API Yalidine. | Non | Espace développeur Yalidine |
| `YALIDINE_API_BASE` | Adresse de l'API Yalidine, si elle diffère de la valeur par défaut. | Non | — |
| `NEXT_PUBLIC_UMAMI_SCRIPT_URL`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | Mesure d'audience Umami **auto-hébergée**, si un jour vous en installez une. | Non | Votre propre instance |

Sans les variables d'administration, la boutique fonctionne normalement et `/admin` affiche un
message expliquant que l'administration n'est pas configurée. Sans les clés VAPID, les
commandes passent normalement et la notification est simplement ignorée.

**Après avoir changé `AUTH_SECRET`, `ADMIN_USERNAME` ou `ADMIN_PASSWORD_HASH`, redémarrez le
serveur** : les sessions déjà ouvertes sont alors invalidées, ce qui est voulu.

## Scripts npm

| Script | Ce qu'il fait |
|---|---|
| `npm run dev` | Serveur de développement sur le port 3210 |
| `npm run build` | Build de production |
| `npm run start` | Sert le build sur le port 3210 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript sans émission |
| `npm run db:local` | PostgreSQL embarqué (à laisser tourner dans son terminal) |
| `npm run db:migrate` | Applique les migrations non encore appliquées |
| `npm run db:seed` | Remplit une base vide. Refuse de tourner si des commandes existent déjà |
| `npm run db:reset` | **Vide**, migre et re-remplit la base. Refuse un hôte non local et `NODE_ENV=production` |
| `npm run db:generate` | Génère une migration à partir du schéma Drizzle |
| `npm run db:studio` | Explorateur de base Drizzle |
| `npm run admin:password` | Génère `AUTH_SECRET` et l'empreinte du mot de passe à coller dans `.env.local` |
| `npm run push:keys` | Génère la paire de clés VAPID des notifications |
| `npm run build:icons` | Regénère les icônes PWA à partir du SVG source |
| `npm run check:csv` | Vérifie l'export CSV des clientes (encodage, guillemets, injection de formules) |
| `npm run sync:dz` | Rafraîchit wilayas et communes depuis Yalidine. Lecture seule. `--dry-run` n'écrit rien |

## L'administration

`/admin`, en français, non indexée, **un seul compte, pas d'inscription**.

Pour créer les identifiants :

```bash
npm run admin:password -- "votre-mot-de-passe"
```

Le script affiche les trois lignes à coller dans `.env.local` — il n'y écrit jamais lui-même —
puis il faut redémarrer le serveur.

Les quatre écrans : les **commandes** (filtrées sur « en attente », avec les boutons appeler et
WhatsApp), les **clientes**, les **produits**, et les **chiffres**.

Le stock d'une pièce est **retiré au moment où la commande passe en « confirmée »**, pas avant :
la même pièce est en rayon dans le magasin, et réserver dès la commande donnerait une fausse
certitude. Une annulation après confirmation remet le stock en rayon.

## Routes publiques

| Route | Contenu |
|---|---|
| `/fr`, `/ar` | Accueil, deux entrées : friperie et prêt-à-porter |
| `/fr/friperie` | Les lots au kilo (poids, public, prix) |
| `/fr/pret-a-porter` | Les pièces, filtrables par catégorie et par taille |
| `/fr/p/[slug]` | Fiche produit ; un lot n'a pas de sélecteur de taille, une pièce en a un |
| `/fr/panier` | Panier (dans le navigateur uniquement) |
| `/fr/commander` | Tunnel de commande |
| `/fr/commande` | Retrouver une commande |
| `/fr/commande/[numéro]` | Suivi d'une commande — numéro **et** téléphone |
| `/fr/boutique` | Adresse, étage, horaires, contact, itinéraire |
| `/fr/cgv` | Conditions générales de vente |
| `/fr/retours` | Rétractation et échanges |
| `/fr/confidentialite` | Confidentialité |

Chaque route existe aussi en `/ar`. Toute autre adresse rend la page 404 traduite.

## Déploiement

1. **Hébergement en Algérie, domaine `.com.dz`** — la loi 18-05 l'impose au commerce
   électronique.
2. **HTTPS obligatoire** : le service worker (donc l'installation en application et les
   notifications) et le cookie de session de l'administration en dépendent.
3. Variables à définir sur le serveur : `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `AUTH_URL`,
   `AUTH_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, et les trois `VAPID_*` si les
   notifications sont voulues.
4. `npm ci` puis `npm run build`, et `npm run start` derrière un reverse proxy.
5. **Appliquer les migrations à chaque déploiement** : `npm run db:migrate`.
6. **`storage/` contient les photos de produits téléversées.** Ce dossier est ignoré par git :
   il doit être sauvegardé **en même temps que la base** et **survivre à un redéploiement**.
   Une base restaurée sans ce dossier donne un catalogue sans photos.
7. Sauvegarder la base régulièrement : c'est là que vivent les commandes et les clientes.

## À fournir par la cliente

Ces valeurs ne sont **pas inventées** dans le code : tant qu'elles manquent, le site affiche
« à confirmer » et n'affiche **aucun lien téléphone ou WhatsApp**.

| Ce qui manque | Où le mettre |
|---|---|
| Numéro de la boutique dans le centre commercial | `src/lib/shop-info.ts` → `storeNumber` |
| Horaires d'ouverture | `src/lib/shop-info.ts` → `openingHours` |
| Numéro de téléphone (`0XXXXXXXXX`) | `src/lib/shop-info.ts` → `phone` |
| Numéro WhatsApp (`0XXXXXXXXX`) | `src/lib/shop-info.ts` → `whatsapp` |
| Numéro du registre du commerce (exigé sur les CGV) | `src/lib/shop-info.ts` → `commercialRegister` |
| Tarifs de livraison réels par wilaya | Table `shipping_rate` (colonnes `price_dzd`, `stopdesk_price_dzd`, `active`) |
| Vraies photos de produits | Administration → Produits → téléverser |

Un seul fichier à modifier pour les cinq premières : remplacez le marqueur `À_COMPLÉTER` par la
valeur réelle et tout le site suit — la page boutique, le pied de page, la confirmation de
commande, les deux pages de suivi et les CGV.

## Points ouverts

- **`npm run sync:dz` n'a jamais tourné.** Il attend `YALIDINE_API_ID` et `YALIDINE_API_TOKEN`.
  Sans lui : les noms de communes restent en français sur les pages arabes, et les wilayas 49 à
  69 n'ont pas de liste de communes.
- **La livraison n'est ouverte que sur Alger (16).** Les 68 autres lignes de `shipping_rate`
  portent des tarifs provisoires et sont désactivées : une commande vers Tamanrasset à un prix
  inventé se paierait sur la marge de la boutique. Ouvrez une wilaya quand vous connaissez son
  tarif réel.
- **`wilaya.active` est temporairement trop restrictif.** Le drapeau dit « nous avons la liste
  des communes », pas « nous livrons ici » ; il exclut aujourd'hui des wilayas bien réelles.
  `sync:dz` le corrigera.
- **Les textes légaux doivent être relus par un juriste avant l'ouverture.** Ils sont écrits
  pour cette boutique et ne citent que la loi 18-05 (dont l'article 20), la loi 18-07 et la loi
  25-11, sans numéro d'article inventé — mais une relecture professionnelle reste nécessaire.

## Structure

```
src/app/(store)/[locale]/   vitrine bilingue (fr par défaut, ar en RTL)
src/app/(admin)/admin/      administration, français uniquement, non indexée
src/app/(media)/media/      sert les photos téléversées depuis storage/
src/components/             composants partagés
src/db/                     schéma Drizzle, seed, instantané géographique
src/lib/                    argent, téléphone, wilayas, catalogue, commande, push
src/lib/shop-info.ts        LES COORDONNÉES DE LA BOUTIQUE — un seul endroit
messages/fr.json, ar.json   toutes les chaînes de l'interface
drizzle/                    migrations SQL
scripts/                    outils en ligne de commande
storage/                    photos téléversées (ignoré par git, à sauvegarder)
```
