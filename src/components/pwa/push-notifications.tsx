"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  isDeviceSubscribed,
  sendTestNotification,
  subscribeToOrderNotifications,
  unsubscribeFromOrderNotifications,
} from "@/lib/push/actions";
import { BusyLabel, buttonClass } from "@/components/ui/controls";
import { afterPaint } from "@/components/ui/use-busy-action";

/**
 * "Notifications de nouvelle commande" — the panel on /admin that registers
 * THIS browser for Web Push.
 *
 * ---------------------------------------------------------------------------
 * The state that matters is the SERVER's, not the browser's
 * ---------------------------------------------------------------------------
 * A browser can hold a PushSubscription for a row that no longer exists (the
 * database was restored, the sender deleted it as dead, a second device was
 * registered and this one was not). Showing "activées" on the strength of
 * `pushManager.getSubscription()` alone would tell the owner her phone will
 * ring when nothing on the server can make it ring — the single most damaging
 * lie this screen could tell. So the browser's subscription is only ever a
 * candidate: `isDeviceSubscribed()` asks the server whether the row is there,
 * and that answer is what the panel shows.
 *
 * ---------------------------------------------------------------------------
 * Why the public key arrives as a prop
 * ---------------------------------------------------------------------------
 * `NEXT_PUBLIC_*` is inlined into the bundle at build time. /admin is
 * force-dynamic, so the server reads the variable per request and passes it
 * down: adding the three lines from `npm run push:keys` to .env.local and
 * restarting is enough, with no rebuild. See src/lib/push/config.ts.
 *
 * Nothing here writes to localStorage: the answer to "is this device
 * registered" is a database row, and a cached copy of it would go stale in
 * exactly the case that hurts.
 */

type Status =
  | "loading"
  /** No service worker / no PushManager / no Notification API. */
  | "unsupported"
  /** The three VAPID variables are missing on the server. */
  | "notConfigured"
  /** The browser permission was refused; only site settings can undo it. */
  | "denied"
  | "off"
  | "on";

/**
 * base64url (what VAPID keys are) -> the bytes `subscribe()` wants.
 *
 * The return type is spelled `Uint8Array<ArrayBuffer>` rather than plain
 * `Uint8Array`: since TypeScript 5.7 the latter also covers a view over a
 * SharedArrayBuffer, which `BufferSource` does not accept. Backing it with an
 * explicit ArrayBuffer is what makes it assignable to `applicationServerKey`.
 */
function urlBase64ToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/**
 * `navigator.serviceWorker.ready`, but it cannot hang for ever.
 *
 * `ready` never REJECTS: it stays pending indefinitely when no registration ever
 * became active — registration failed and was swallowed with a warning by
 * <ServiceWorkerRegistration />, a private window refused the worker, a policy
 * blocks it. A pending promise leaves `status` at "loading", and the panel then
 * renders nothing at all: the owner gets an orders board with no notifications
 * section and no explanation, on the one screen where she would look to find out
 * why her phone is quiet. The enable button has the same failure — it sticks on
 * "Activation…" for ever, because `busy` is only cleared in a `finally` that is
 * never reached. Time it out so the existing catch can say what it means to her.
 */
function serviceWorkerReady(timeoutMs = 10_000): Promise<ServiceWorkerRegistration> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("sw-not-ready")), timeoutMs);
    }),
  ]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

/** The two keys a subscription carries, base64url, as the server stores them. */
function readKeys(subscription: PushSubscription): { p256dh: string; auth: string } | null {
  const json = subscription.toJSON();
  const keys = json.keys;
  if (!keys || typeof keys.p256dh !== "string" || typeof keys.auth !== "string") return null;
  return { p256dh: keys.p256dh, auth: keys.auth };
}

export function PushNotifications({
  vapidPublicKey,
}: {
  /** null when the server has no VAPID trio: the panel then explains that. */
  vapidPublicKey: string | null;
}): React.JSX.Element | null {
  const t = useTranslations("admin.push");

  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState<null | "enabling" | "disabling" | "testing">(null);
  const [message, setMessage] = useState<string | null>(null);
  /** Set once the component unmounts, so no setState lands after it. */
  const alive = useRef(true);

  /**
   * The actions return a message KEY, never a French sentence. There are only
   * three of them, so they are mapped by hand rather than through the widened
   * root translator the orders board needs: an exhaustive switch is checked by
   * the compiler, a runtime key lookup is not.
   */
  const errorText = useCallback(
    (key: string): string => {
      if (key === "admin.push.notConfigured") return t("notConfigured");
      if (key === "admin.push.testFailed") return t("testFailed");
      return t("error");
    },
    [t],
  );

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // ---- initial read: what does the SERVER say about this device? ----------
  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!pushSupported()) {
        if (!cancelled) setStatus("unsupported");
        return;
      }
      if (!vapidPublicKey) {
        if (!cancelled) setStatus("notConfigured");
        return;
      }
      if (Notification.permission === "denied") {
        if (!cancelled) setStatus("denied");
        return;
      }

      // Two separate try blocks, and the split is the point: only a genuine
      // CAPABILITY failure may say "unsupported". Telling her that her phone
      // cannot do notifications — the message sends her to buy another browser
      // — because a server call happened to fail would be a lie she has no way
      // to see through.
      let subscription: PushSubscription | null;
      try {
        // The worker is registered by <ServiceWorkerRegistration /> in the
        // layout; `ready` waits for it instead of racing it. A browser that
        // refuses a service worker (private window, insecure origin) lands
        // here: say "not supported", which is what it means to her, rather
        // than showing a button that can only fail.
        const registration = await serviceWorkerReady();
        subscription = await registration.pushManager.getSubscription();
      } catch {
        if (!cancelled) setStatus("unsupported");
        return;
      }

      if (!subscription) {
        if (!cancelled) setStatus("off");
        return;
      }

      try {
        const known = await isDeviceSubscribed(subscription.endpoint);
        if (!cancelled) setStatus(known ? "on" : "off");
      } catch {
        // `requireAdmin()` on an expired session, a network blip, or an action
        // id that no longer exists after a redeploy — all of them likely on an
        // /admin tab that has been open for hours. The browser is fine; we
        // simply cannot CONFIRM the row, and only a server confirmation may
        // show "activées". Fall back to "off" so the "Activer les
        // notifications" button stays in front of her, and say why. Re-tapping
        // it is safe: subscribeToOrderNotifications updates an existing
        // endpoint in place.
        if (!cancelled) {
          setStatus("off");
          setMessage(t("error"));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [vapidPublicKey, t]);

  // ---- enable -------------------------------------------------------------
  const enable = useCallback(async () => {
    if (!vapidPublicKey) return;
    setMessage(null);
    setBusy("enabling");

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        if (alive.current) setStatus(permission === "denied" ? "denied" : "off");
        return;
      }

      const registration = await serviceWorkerReady();
      const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);

      let subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        // An existing subscription made against ANOTHER application server key
        // (the pair was rotated) makes `subscribe()` throw InvalidStateError.
        // Drop it and take a fresh one rather than leaving her stuck.
        const current = subscription.options.applicationServerKey;
        if (!current || !sameKey(current, applicationServerKey)) {
          await subscription.unsubscribe().catch(() => undefined);
          subscription = null;
        }
      }

      subscription ??= await registration.pushManager.subscribe({
        // Required by every browser: a push may only be sent with a payload
        // the user can see. We never wake the device silently.
        userVisibleOnly: true,
        applicationServerKey,
      });

      const keys = readKeys(subscription);
      if (!keys) {
        if (alive.current) setMessage(t("error"));
        return;
      }

      const result = await subscribeToOrderNotifications({
        endpoint: subscription.endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        // Truncated to the column width; it is only ever shown back to her so
        // she can tell two devices apart.
        userAgent: navigator.userAgent.slice(0, 300),
      });

      if (!alive.current) return;
      if (!result.ok) {
        // The server refuses to store a subscription it could never send to.
        setStatus(result.error === "admin.push.notConfigured" ? "notConfigured" : "off");
        setMessage(errorText(result.error));
        return;
      }

      // Hand the public key to the worker, which keeps it in Cache Storage.
      // It is what lets `pushsubscriptionchange` re-subscribe on its own, with
      // no page open, when the browser later rotates this subscription — see
      // the SUBSCRIPTION RENEWAL block in public/sw.js. Best effort: if it does
      // not land, the only thing lost is the background recovery, and this
      // panel still repairs the state on her next visit to /admin.
      (registration.active ?? navigator.serviceWorker.controller)?.postMessage({
        type: "vapid-key",
        key: vapidPublicKey,
      });

      setStatus("on");
    } catch {
      if (alive.current) setMessage(t("error"));
    } finally {
      if (alive.current) setBusy(null);
    }
  }, [errorText, t, vapidPublicKey]);

  // ---- disable ------------------------------------------------------------
  const disable = useCallback(async () => {
    setMessage(null);
    setBusy("disabling");
    // Spinner first, then the work (ronde 4).
    await afterPaint();

    try {
      const registration = await serviceWorkerReady();
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        // The server row goes FIRST. If the browser unsubscribed first and the
        // server call then failed, the row would survive with no way left to
        // name its endpoint — a dead row that keeps getting sent to until a
        // 410 finally clears it.
        const result = await unsubscribeFromOrderNotifications(subscription.endpoint);
        if (!result.ok) {
          if (alive.current) setMessage(errorText(result.error));
          return;
        }
        await subscription.unsubscribe().catch(() => undefined);
      }

      if (alive.current) setStatus("off");
    } catch {
      if (alive.current) setMessage(t("error"));
    } finally {
      if (alive.current) setBusy(null);
    }
  }, [errorText, t]);

  // ---- test ---------------------------------------------------------------
  const test = useCallback(async () => {
    setMessage(null);
    setBusy("testing");
    await afterPaint();
    try {
      const result = await sendTestNotification();
      if (!alive.current) return;
      setMessage(result.ok ? t("testSent") : errorText(result.error));
    } catch {
      // requireAdmin() throws on an expired session; silence would read as "sent".
      if (alive.current) setMessage(t("error"));
    } finally {
      if (alive.current) setBusy(null);
    }
  }, [errorText, t]);

  // ---- render -------------------------------------------------------------
  // Nothing at all while the first read is in flight: a panel that flashes
  // "désactivées" and then corrects itself teaches her to distrust it.
  if (status === "loading") return null;

  // ONCE IT WORKS, GET OUT OF THE WAY. This panel sits above the orders board,
  // the one screen she lives on: in the steady state it is a single line with
  // two text buttons, not a card competing with her orders. The explanatory
  // card below is for the state where she still has a decision to make.
  if (status === "on") {
    return (
      <section aria-labelledby="push-title" className="mx-auto w-full max-w-screen-sm px-4 pt-4">
        <h2 id="push-title" className="sr-only">
          {t("title")}
        </h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-pierre">
          <span className="font-medium">{t("enabled")}</span>
          {/* aria-disabled, never disabled: a busy button keeps the focus. */}
          <button
            type="button"
            onClick={() => {
              if (busy === null) void test();
            }}
            aria-disabled={busy !== null ? true : undefined}
            className={buttonClass("quiet")}
          >
            <BusyLabel busy={busy === "testing"} label={t("testSend")} busyLabel={t("testSending")} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (busy === null) void disable();
            }}
            aria-disabled={busy !== null ? true : undefined}
            className={buttonClass("quiet")}
          >
            <BusyLabel busy={busy === "disabling"} label={t("disable")} />
          </button>
        </div>
        <p role="status" aria-live="polite" className="min-h-5 text-sm text-encre">
          {message ?? ""}
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="push-title"
      className="mx-auto w-full max-w-screen-sm px-4 pt-4"
    >
      <div className="rounded-card border border-filet bg-chaux-ombree/60 px-4 py-4">
        <h2 id="push-title" className="text-base font-semibold leading-snug text-encre">
          {t("title")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-pierre">{t("intro")}</p>

        {status === "unsupported" ? (
          <p className="mt-3 text-sm leading-relaxed text-pierre">{t("unsupported")}</p>
        ) : null}

        {status === "notConfigured" ? (
          <p className="mt-3 rounded-card border border-encre bg-chaux px-4 py-3 text-sm leading-relaxed text-encre">
            {t("notConfigured")}
          </p>
        ) : null}

        {status === "denied" ? (
          <p className="mt-3 rounded-card border border-encre bg-chaux px-4 py-3 text-sm leading-relaxed text-encre">
            {t("denied")}
          </p>
        ) : null}

        {status === "off" ? (
          <>
            <p className="mt-3 text-sm font-medium text-pierre">{t("disabled")}</p>
            {/* No wait before the work here: the permission prompt of the
                browser must follow the tap directly. */}
            <button
              type="button"
              onClick={() => {
                if (busy === null) void enable();
              }}
              aria-disabled={busy !== null ? true : undefined}
              className={`${buttonClass("primary")} mt-3`}
            >
              <BusyLabel busy={busy === "enabling"} label={t("enable")} busyLabel={t("enabling")} />
            </button>
          </>
        ) : null}

        {/* One live region for every outcome, so a screen reader announces the
            result of the tap she just made. */}
        <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-encre">
          {message ?? ""}
        </p>
      </div>
    </section>
  );
}

/** True when two application server keys are byte-for-byte the same. */
function sameKey(a: ArrayBuffer, b: Uint8Array<ArrayBuffer>): boolean {
  const left = new Uint8Array(a);
  if (left.length !== b.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== b[i]) return false;
  }
  return true;
}
