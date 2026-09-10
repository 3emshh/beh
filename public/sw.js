/*
  BEH service worker — the app shell, and nothing else.

  ---------------------------------------------------------------------------
  THE RULE, in one paragraph.

  This worker caches an ALLOW-LIST: a request is stored only if its path
  matches `isShellAsset()` below — build-hashed assets under /_next/static/,
  the PWA icons, the manifest, and the single offline page. Everything else is
  network-only: the worker does not even call `respondWith()` for it, so the
  browser fetches it exactly as it would with no worker installed.

  It is an allow-list and not a deny-list on purpose. A deny-list has to
  enumerate every path that could carry personal data — /admin, /admin/leads,
  /admin/produits, /api, /media, /commande, the RSC payloads those pages fetch
  with ?_rsc=, whatever the next phase adds — and one forgotten entry writes an
  order, a customer's name, her phone number or her address onto a phone that
  can be lost, sold or handed to someone else. With an allow-list, a path that
  nobody thought about is simply not cached. Nothing that requires a session,
  and nothing that names a person, can enter the cache: a reviewer only has to
  read `isShellAsset()`.

  The one thing that looks like an exception and is not: the admin's own
  JavaScript chunks live under /_next/static/chunks/ and are cached. Those are
  build output, served to anyone who asks, identical for every visitor and
  containing no data at all — the admin's *code* is public, the admin's *data*
  never is.

  No Workbox, no next-pwa. Roughly a hundred lines whose correctness is the
  whole point of the file; a library would hide the rule above behind a
  strategy name.
  ---------------------------------------------------------------------------
*/

// The cache is named after the BUILD, never by hand.
//
// This file is a static asset: its bytes are identical from one deploy to the
// next, so a browser that has it installed sees "same worker" and re-runs
// neither `install` nor `activate`. A hand-bumped constant here only works if
// a human remembers, and the one thing that must not depend on memory is the
// rule that clears an old build off a device.
//
// So the registration in src/components/pwa/service-worker-registration.tsx
// asks for `/sw.js?v=<build id>`, which makes the SCRIPT URL differ per build
// — the update flow runs — and we read that same `v` back out of the script's
// own URL here. `activate` below then deletes every cache that is not this
// one, which is what finally prunes the previous build's hashed chunks and
// re-fetches the non-hashed shell (the icons, the manifest, /offline.html).
const SW_VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE_NAME = `beh-shell-${SW_VERSION}`;

// A second, deliberately UNVERSIONED cache, exempt from the purge in `activate`
// because it is not shell and a new build must not wipe it. It holds exactly one
// value: the VAPID PUBLIC key, so the worker can re-subscribe on its own when
// the browser rotates a subscription — see the SUBSCRIPTION RENEWAL block near
// the bottom of this file. That key is the same public string the /admin page
// already hands to the browser. Nothing personal is ever written here.
const META_CACHE = "beh-meta";

const OFFLINE_URL = "/offline.html";

// Precached at install so the offline page is guaranteed to be there the first
// time the network drops, including on the very first navigation after it.
const PRECACHE_REQUIRED = [OFFLINE_URL];
const PRECACHE_OPTIONAL = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  // The notification badge (see the push handler). It belongs in the shell
  // like the other icons: it is what the status bar draws next to the clock.
  "/icons/badge-72.png",
];

/**
 * THE ALLOW-LIST. Same-origin GET paths that may be stored. Nothing else ever
 * reaches the cache.
 *
 * A service worker cannot read the Cookie header of a request (it is a
 * forbidden header name and is stripped from `request.headers`), so "never
 * cache an authenticated response" cannot be implemented as a check — which is
 * precisely why the decision is made on the path, before the request is even
 * sent, rather than on the response.
 */
function isShellAsset(url) {
  if (url.origin !== self.location.origin) return false;

  const path = url.pathname;

  return (
    // Build-hashed and immutable: JS chunks, CSS, self-hosted font files.
    path.startsWith("/_next/static/") ||
    // The PWA icons.
    path.startsWith("/icons/") ||
    path === "/manifest.webmanifest" ||
    path === OFFLINE_URL
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // `cache: "reload"` so a stale HTTP-cache copy of the offline page
      // cannot be baked into the shell.
      await cache.addAll(
        PRECACHE_REQUIRED.map((url) => new Request(url, { cache: "reload" })),
      );
      // Best effort: a missing icon must not leave the worker uninstalled and
      // the offline page unreachable.
      await Promise.allSettled(
        PRECACHE_OPTIONAL.map((url) =>
          cache.add(new Request(url, { cache: "reload" })),
        ),
      );
      // Activate this version at once instead of waiting for every tab to
      // close. The worker stores no state a running page could depend on, and
      // a new version may exist exactly because the caching rule was tightened
      // — waiting would keep the old rule alive for days.
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          // Every shell cache but this build's, so an old build's chunks and
          // its copy of the offline page cannot linger. META_CACHE is spared:
          // it is the VAPID public key, not shell — see its declaration.
          .filter((name) => name !== CACHE_NAME && name !== META_CACHE)
          .map((name) => caches.delete(name)),
      );
      // Take over the pages that are already open, for the same reason as
      // skipWaiting above, and so the first install starts serving the offline
      // fallback without a reload.
      await self.clients.claim();
    })(),
  );
});

/** Immutable assets: cache first, and only ever store a clean 200. */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);

  const hit = await cache.match(request);
  if (hit) return hit;

  const response = await fetch(request);

  // `type === "basic"` means same-origin and fully readable; an opaque or
  // redirected response is passed through without being stored. 200 only, so
  // no partial (206) or error page ever becomes the cached copy of an asset.
  if (response.status === 200 && response.type === "basic") {
    await cache.put(request, response.clone());
  }

  return response;
}

/**
 * Page loads: always the network, never the cache. When the network is gone,
 * the offline page — which is a static file that mentions nobody.
 */
async function navigateOrOffline(request) {
  try {
    return await fetch(request);
  } catch {
    const cached = await caches.match(OFFLINE_URL);
    return (
      cached ??
      new Response("Hors connexion.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    );
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;

  // Anything that is not a plain GET (a server action POST, a form submit) is
  // left entirely to the browser.
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Cross-origin is out of scope: the app makes no third-party request, and a
  // worker that started proxying one would be a bug worth seeing.
  if (url.origin !== self.location.origin) return;

  if (isShellAsset(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(navigateOrOffline(request));
    return;
  }

  // Everything else — /admin and its RSC payloads, /api, /media, /commande,
  // and every path not yet invented — falls through with no `respondWith()`.
  // Network-only, nothing stored.
});

// ---- PUSH (owned by the Web Push work) -------------------------------------
/*
  A new order arrived. The payload is built by src/lib/push/notify.ts and holds
  three things and no more: the order number, the total, and pickup-or-delivery.

  NOTHING PERSONAL IS IN HERE, and that is a decision, not an oversight: this
  text is displayed on a LOCK SCREEN, possibly on a counter in front of another
  customer. The name, the telephone number and the address are one tap away,
  behind the admin session, on the card this notification opens.

  Nothing is cached, read from the cache, or written anywhere by this handler.
  The payload lives in the notification the system draws and dies with it.
*/

/** The service worker's own fallback, for a push that carries no payload. */
const PUSH_FALLBACK = {
  title: "Nouvelle commande",
  body: "Ouvrez l'administration pour la voir.",
  url: "/admin",
  tag: "beh-order",
};

/**
 * Read the JSON payload, defensively.
 *
 * A worker installed on the phone months ago can be woken by a payload shape it
 * has never seen (or by no payload at all — some push services send a bare
 * wake-up). Falling back to a generic French notification is always better than
 * throwing, which would show the browser's own "Ce site a été mis à jour en
 * arrière-plan" notification instead.
 */
function readPushPayload(event) {
  if (!event.data) return PUSH_FALLBACK;

  let data;
  try {
    data = event.data.json();
  } catch {
    return PUSH_FALLBACK;
  }

  if (!data || typeof data !== "object") return PUSH_FALLBACK;

  const title = typeof data.title === "string" && data.title.length > 0 ? data.title : PUSH_FALLBACK.title;
  const body = typeof data.body === "string" && data.body.length > 0 ? data.body : PUSH_FALLBACK.body;
  const tag = typeof data.tag === "string" && data.tag.length > 0 ? data.tag : PUSH_FALLBACK.tag;

  // The click target is turned into a same-origin PATH here, and never used
  // raw: a payload is a message from the network, and a notification that could
  // be made to open "https://ailleurs.example" on tap would be a real hole.
  return { title, body, tag, url: sameOriginPath(data.url) };
}

/** A same-origin path ("/admin?ouvert=..."), or the board. Never off-site. */
function sameOriginPath(value) {
  if (typeof value !== "string" || value.length === 0) return PUSH_FALLBACK.url;
  try {
    const url = new URL(value, self.location.origin);
    if (url.origin !== self.location.origin) return PUSH_FALLBACK.url;
    return url.pathname + url.search;
  } catch {
    return PUSH_FALLBACK.url;
  }
}

self.addEventListener("push", (event) => {
  const payload = readPushPayload(event);

  // waitUntil keeps the worker alive until the notification is actually shown.
  // Without it the browser may kill the worker first and then, having been
  // handed a payload it never displayed, show its own "site updated in the
  // background" notice instead.
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      // NOT the app icon. Android draws the badge at ~24 px in the status bar
      // and keeps only its ALPHA channel, tinting the result: a full-bleed
      // opaque rounded square (which icon-192.png is) collapses into a
      // featureless grey blob next to the clock. badge-72.png is the "BEH"
      // letterforms alone on a transparent ground, so the alpha IS the mark.
      badge: "/icons/badge-72.png",
      // The click target travels in `data`, which is what notificationclick
      // reads back below.
      data: { url: payload.url },
      // One notification per order: a resend replaces it instead of stacking a
      // second copy of the same order.
      tag: payload.tag,
      // ...but it does alert again, because the second push for an order is
      // never sent for nothing.
      renotify: true,
      // It stays on screen until she acts on it. A missed order is the one
      // failure this whole feature exists to prevent.
      requireInteraction: true,
    }),
  );
});
// ---- END PUSH --------------------------------------------------------------

// ---- SUBSCRIPTION RENEWAL --------------------------------------------------
/*
  A push subscription is not permanent. The browser rotates it on its own — after
  a long silence, under storage pressure, when the application server key
  changes. The old endpoint then answers 410, src/lib/push/notify.ts deletes the
  row as dead, and from that moment every order arrives and HER PHONE STAYS
  SILENT. Nothing tells her: the /admin panel does re-read the truth and fall
  back to "désactivées", but only on her next visit to /admin — which is exactly
  the visit this whole feature exists to make unnecessary.

  `pushsubscriptionchange` is the browser's one warning that this happened. We
  take a fresh subscription here, in the background, and POST it to
  /admin/push/resubscribe. A service-worker `fetch` carries the same-origin
  session cookie, so that route's `requireAdmin()` gates it exactly as the server
  action does — this adds no way in.

  KNOWN LIMIT, so it is not oversold: WebKit does not fire this event, so on an
  iPhone the /admin panel's own read stays the only recovery. On Android/Chrome,
  which is the phone this feature is aimed at, it closes the hole.
*/

/** Where the public key lives inside META_CACHE. Not a real network URL. */
const VAPID_KEY_URL = "/__beh/vapid";

/**
 * Re-subscribing needs the SAME application server key, and the event does not
 * reliably carry it: `event.oldSubscription` is null in several browsers. The
 * /admin panel posts the key to us after every successful subscribe, and we keep
 * it in Cache Storage rather than in a module variable — a service worker is
 * killed and restarted constantly, and a variable would never survive to the
 * moment it is needed.
 */
async function storeVapidKey(key) {
  const cache = await caches.open(META_CACHE);
  await cache.put(
    VAPID_KEY_URL,
    new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8" } }),
  );
}

async function readStoredVapidKey() {
  // `caches.open` and not `caches.match(url, { cacheName })`: the latter has
  // historically REJECTED rather than resolving undefined when the named cache
  // does not exist yet, which is the state of a worker that has never been
  // handed a key.
  const cache = await caches.open(META_CACHE);
  const hit = await cache.match(VAPID_KEY_URL);
  if (!hit) return null;
  const key = (await hit.text()).trim();
  return key.length > 0 ? key : null;
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "vapid-key" || typeof data.key !== "string") return;
  // Shape-checked before it is stored: a base64url VAPID public key and nothing
  // else may be written, so this channel cannot be turned into a scratchpad.
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(data.key)) return;
  event.waitUntil(storeVapidKey(data.key).catch(() => undefined));
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        // Some browsers have already made the replacement for us.
        let subscription = event.newSubscription ?? null;

        if (!subscription) {
          const key =
            event.oldSubscription?.options?.applicationServerKey ??
            (await readStoredVapidKey());
          // No key means this worker never saw a successful subscribe. There is
          // nothing to renew, and subscribing without one would produce an
          // endpoint the server could never send to.
          if (!key) return;

          subscription = await self.registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: key,
          });
        }

        await fetch("/admin/push/resubscribe", {
          method: "POST",
          // The admin session cookie: the route is behind requireAdmin().
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(subscription.toJSON()),
        });
      } catch {
        // Nothing can be done from a background event, and nothing may be
        // logged here — an endpoint is a device identifier and a capability.
        // The /admin panel still self-heals on her next visit.
      }
    })(),
  );
});
// ---- END SUBSCRIPTION RENEWAL ----------------------------------------------

// ---- NOTIFICATIONCLICK (owned by the Web Push work) ------------------------
/*
  She tapped the notification. The job is to land her on THAT order — the board
  understands `/admin?ouvert=BEH-2026-0008` and pre-opens the matching card —
  and to do it in the window she already has open rather than piling up a new
  tab per order.

  Order of preference:
    1. an admin window that is already open  -> focus it and navigate it there;
    2. any window of this site               -> same;
    3. none                                  -> open one.

  `navigate()` is not implemented everywhere (and it rejects on a client that
  has since been discarded), so every step is wrapped: a failure must still
  leave her with a focused window, never with a tap that did nothing.

  It reads `sameOriginPath()` and `PUSH_FALLBACK` from the PUSH block above:
  the two blocks are one feature and this one must stay BELOW it.
*/

/** Focus an open window and point it at `path`, or open a new one. */
async function openAdminAt(path) {
  const target = new URL(path, self.location.origin).href;

  const windows = await self.clients.matchAll({
    type: "window",
    // The pages of this origin are not necessarily controlled by this worker
    // yet (a tab loaded before the worker took over), and one of those is still
    // the window she is looking at.
    includeUncontrolled: true,
  });

  const sameOrigin = windows.filter((client) => {
    try {
      return new URL(client.url).origin === self.location.origin;
    } catch {
      return false;
    }
  });

  // An admin tab first: it is the one she works in, and navigating the
  // storefront tab out from under her would lose her place in the shop.
  const adminFirst = [
    ...sameOrigin.filter((client) => new URL(client.url).pathname.startsWith("/admin")),
    ...sameOrigin.filter((client) => !new URL(client.url).pathname.startsWith("/admin")),
  ];

  for (const client of adminFirst) {
    let focused;
    try {
      focused = (await client.focus()) || client;
    } catch {
      // This window is gone (closed between matchAll and focus). Try the next
      // one, and fall through to openWindow if there is none.
      continue;
    }

    if (typeof focused.navigate === "function") {
      try {
        await focused.navigate(target);
      } catch {
        // Focused but not navigated: she is at least looking at the admin.
        // Deliberately NOT falling through to another window — moving a second
        // tab now would be worse than leaving her one tap from the board.
      }
    }
    return;
  }

  if (self.clients.openWindow) {
    try {
      await self.clients.openWindow(target);
    } catch {
      // Browsers only allow focus() and openWindow() while a notification
      // click is being handled with its user-gesture flag set. Nothing else can
      // be done here, and an unhandled rejection inside waitUntil() would be
      // logged by the browser as a service worker error for no benefit.
    }
  }
}

self.addEventListener("notificationclick", (event) => {
  // Close it first: on Android a notification left open after the tap sits
  // there and she taps it again wondering why nothing happened.
  event.notification.close();

  const data = event.notification.data;
  const path =
    data && typeof data.url === "string" ? sameOriginPath(data.url) : PUSH_FALLBACK.url;

  // waitUntil is what keeps the worker alive across the await chain above:
  // without it the worker can be terminated the moment this listener returns,
  // and openWindow/navigate would never run.
  event.waitUntil(openAdminAt(path));
});
// ---- END NOTIFICATIONCLICK -------------------------------------------------
