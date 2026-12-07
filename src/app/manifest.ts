import type { MetadataRoute } from "next";

/**
 * The web app manifest, served at /manifest.webmanifest.
 *
 * Written as an app-router metadata route rather than a hand-kept
 * public/manifest.json so TypeScript checks the shape: a typo in `display` or
 * a missing icon size is a build error here, and silently "not installable" in
 * a static file.
 *
 * French only, like the admin: the person who installs this is the owner. The
 * storefront stays a normal website for customers.
 *
 * `start_url: "/admin"` is deliberate. The install button is only ever offered
 * in the dashboard, in Réglages (see src/components/pwa/install-app.tsx), and a
 * push notification about a new order opens /admin?ouvert=<numero>. Opening
 * the installed icon on the orders board is what she expects; `scope: "/"` is
 * kept deliberately so the "Voir la boutique" link in Réglages stays inside
 * the installed window instead of kicking her out into the browser.
 *
 * Because start_url points at the admin, this manifest is linked ONLY from the
 * admin document. The storefront used to link it too, which meant Chrome
 * offered "Installer l'application" on /fr and a customer who accepted got a
 * home-screen icon that opened the owner's password screen with no way back to
 * the shop. The storefront keeps the apple-touch-icon — iOS takes a
 * home-screen bookmark's icon from that, with no manifest involved — so a
 * customer who adds the shop by hand still gets the right icon, as a normal
 * Safari tab.
 *
 * `id` is stated explicitly rather than derived from start_url: the identity of
 * an installed app is its id, so pinning it now means a later change of
 * start_url updates the installed app instead of registering a second one and
 * leaving a dead icon on her home screen.
 *
 * Colours are the design tokens from src/app/globals.css: --color-chaux
 * (#f3f8f8) is the ground of every page, so both the splash background and the
 * system chrome use it. It matches the `themeColor` already declared in the
 * viewport of both root layouts — a mismatch between the two is what makes the
 * status bar flash a different colour on launch.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Boutique d'Élégance Hollandaise",
    short_name: "BEH",
    description:
      "Friperie au kilo et prêt-à-porter à Bab Ezzouar, Alger. Espace de gestion des commandes.",
    lang: "fr",
    dir: "ltr",
    display: "standalone",
    orientation: "portrait",
    id: "/admin",
    start_url: "/admin",
    scope: "/",
    background_color: "#f3f8f8",
    theme_color: "#f3f8f8",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      // Separate files, not the same PNG declared twice: the "any" icons are a
      // rounded square with almost no margin, and Android's mask would bite
      // into the letters. These keep the mark inside the central safe circle.
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
