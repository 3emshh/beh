"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js. Mounted in BOTH root layouts (admin and storefront).
 *
 * Storefront too, and not only the owner's admin, for one reason: the shop is
 * read on Algerian mobile data. The worker caches build-hashed assets under
 * /_next/static/ — the JS, the CSS and the self-hosted fonts — so a second
 * visit costs the network only the HTML. It is the same worker with the same
 * allow-list, so a customer's device stores exactly as little about her as the
 * owner's does about her customers: read the rule at the top of public/sw.js.
 *
 * Renders nothing. Registration is deferred to `load` so it never competes
 * with the requests the page itself needs, and every failure is swallowed
 * after a warning: a browser without service workers (or a private window that
 * refuses one) must still get a perfectly working website.
 */
/**
 * Inlined by `next build` from next.config.ts (`env`). "dev" is only ever seen
 * by a checkout that somehow builds without that config; it still works, it
 * just stops distinguishing builds.
 */
const SW_VERSION = process.env.NEXT_PUBLIC_SW_VERSION ?? "dev";

export function ServiceWorkerRegistration(): null {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    // A service worker only registers on a secure origin. localhost counts;
    // plain http anywhere else would just log a confusing SecurityError.
    const secure = window.isSecureContext;
    if (!secure) return;

    const register = () => {
      // `?v=<build>` is not decoration. public/sw.js is a static file whose
      // bytes never change, and a browser only re-installs a worker whose
      // SCRIPT changes — so without this a redeploy leaves the old worker (and
      // every cache entry of every past build) in place for ever. A different
      // URL is a different worker: install re-precaches, skipWaiting +
      // clients.claim promote it, and activate deletes the stale caches. The
      // worker reads the same `v` back out of self.location to name its cache.
      // Registered at scope "/" regardless of the query, so the registration is
      // replaced rather than duplicated.
      const url = `/sw.js?v=${encodeURIComponent(SW_VERSION)}`;
      navigator.serviceWorker.register(url, { scope: "/" }).catch((error: unknown) => {
        console.warn("[pwa] service worker registration failed", error);
      });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }

    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
