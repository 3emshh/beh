"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * "Installer l'application", on /admin only.
 *
 * Two paths, because the platforms are not comparable:
 *
 * - Chrome / Edge on Android fire `beforeinstallprompt`. We keep the event and
 *   put a real button in front of it, so installing is one tap.
 *
 * - iOS fires nothing. Safari has no install prompt and never will; the only
 *   way in is Partager -> "Sur l'écran d'accueil". Worse, on iPhone the app
 *   only behaves like an app — and web push notifications only exist at all —
 *   once it has been added to the home screen. The owner has to know that, so
 *   the instructions and that warning are shown as a full block with the
 *   warning called out, not as a line of small print she will scroll past.
 *
 * When the app is already installed the component renders nothing: the check
 * is `display-mode: standalone` plus Safari's legacy `navigator.standalone`,
 * which is what an iPhone home-screen launch actually sets.
 *
 * Dismissal is remembered in localStorage so the board is never nagged twice.
 * The card sits above the orders, never over them: nothing here can cover a
 * button she needs.
 */

const DISMISS_KEY = "beh.pwa.install-hint.dismissed";

/** Not in lib.dom: Chrome's install prompt event. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Mode = "hidden" | "prompt" | "ios" | "installed";

function isStandalone(): boolean {
  if (window.matchMedia("(display-mode: standalone)").matches) return true;
  // iOS home-screen launch: Safari sets this and reports no display-mode.
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports itself as a Mac; the touch points give it away.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    // Private mode or blocked storage: showing the card is the safe failure.
    return false;
  }
}

function writeDismissed(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    // Nothing to do: she will see the card again next time, which is harmless.
  }
}

export function InstallHint(): React.JSX.Element | null {
  const t = useTranslations("admin.pwa");
  const [mode, setMode] = useState<Mode>("hidden");
  const deferred = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isStandalone()) return;

    const onInstalled = () => {
      deferred.current = null;
      writeDismissed();
      setMode("installed");
    };
    window.addEventListener("appinstalled", onInstalled);

    if (readDismissed()) {
      // Still listen for `appinstalled`: confirming the install is useful even
      // to someone who dismissed the card earlier.
      return () => window.removeEventListener("appinstalled", onInstalled);
    }

    // iOS first, and exclusively: Safari never fires `beforeinstallprompt`, so
    // the only correct screen there is the Partager instructions. Not
    // listening at all — rather than listening and letting the event win —
    // keeps a browser that reports an iPhone user agent while implementing the
    // Chrome event (a desktop emulator, a webview) from showing her an
    // "Installer l'application" button that an iPhone cannot honour.
    if (isIos()) {
      setMode("ios");
      return () => window.removeEventListener("appinstalled", onInstalled);
    }

    const onBeforeInstallPrompt = (event: Event) => {
      // Without preventDefault, Chrome shows its own mini-infobar instead.
      event.preventDefault();
      deferred.current = event as BeforeInstallPromptEvent;
      setMode("prompt");
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    const event = deferred.current;
    if (!event) return;
    deferred.current = null;
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      // A prompt can only be used once; if she said no, stop offering it for
      // this session rather than showing a button that does nothing.
      if (outcome === "dismissed") setMode("hidden");
    } catch {
      setMode("hidden");
    }
  }, []);

  const dismiss = useCallback(() => {
    writeDismissed();
    setMode("hidden");
  }, []);

  if (mode === "hidden") return null;

  if (mode === "installed") {
    return (
      <section className="mx-auto w-full max-w-screen-sm px-4 pt-4">
        <p className="rounded-card border border-sand bg-cream-deep/60 px-4 py-3 text-sm text-charcoal-soft">
          {t("install.installed")}
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="pwa-install-title"
      className="mx-auto w-full max-w-screen-sm px-4 pt-4"
    >
      <div className="rounded-card border border-sand bg-cream-deep/60 px-4 py-4">
        <h2
          id="pwa-install-title"
          className="text-base font-semibold leading-snug text-charcoal"
        >
          {t("install.title")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-charcoal-soft">
          {t("install.body")}
        </p>

        {mode === "prompt" ? (
          <button
            type="button"
            onClick={install}
            className="tap mt-4 inline-flex items-center justify-center rounded-full bg-accent px-5 py-2 text-sm font-semibold text-cream"
          >
            {t("install.button")}
          </button>
        ) : (
          <div className="mt-4 border-t border-sand pt-4">
            <h3 className="text-sm font-semibold text-charcoal">{t("ios.title")}</h3>
            <p className="mt-2 text-sm leading-relaxed text-charcoal-soft">
              {t("ios.body")}
            </p>
            {/* The client asked for this to be unmissable, so it is a block of
                its own in the accent colour, not a footnote. */}
            <p className="mt-3 rounded-card border border-accent bg-accent-soft px-4 py-3 text-sm font-medium leading-relaxed text-charcoal">
              {t("ios.note")}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={dismiss}
          className="tap mt-3 inline-flex items-center text-sm font-medium text-muted underline underline-offset-4"
        >
          {t("install.dismiss")}
        </button>
      </div>
    </section>
  );
}
