"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { buttonClass } from "@/components/ui/controls";

/**
 * "Application", a section of Réglages (/admin/reglages, ronde 6).
 *
 * Two paths, because the platforms are not comparable:
 *
 * - Chrome / Edge on Android fire `beforeinstallprompt`. We keep the event and
 *   put a real button in front of it, so installing is one tap. Without the
 *   event there is no button: one that cannot do anything would be a lie.
 *
 * - iOS fires nothing. Safari has no install prompt and never will; the only
 *   way in is Partager -> "Sur l'écran d'accueil". Worse, on iPhone the app
 *   only behaves like an app, and web push notifications only exist at all,
 *   once it has been added to the home screen. The steps and that warning are
 *   behind "Sur iPhone et iPad", open on an iPhone.
 *
 * When the app is already installed it says so: the check is
 * `display-mode: standalone` plus Safari's legacy `navigator.standalone`,
 * which is what an iPhone home-screen launch actually sets.
 *
 * It used to be a card above the orders that she could put away ("Plus tard").
 * In Réglages it is only there when she comes to look, so there is nothing to
 * put away and nothing is kept on the device.
 */

/** Not in lib.dom: Chrome's install prompt event. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Mode = "plain" | "prompt" | "ios" | "installed";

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

export function InstallApp({ heading }: { heading: string }): React.JSX.Element {
  const t = useTranslations("admin.pwa");
  // "plain" is also the server render: the sentence and the iPhone steps.
  const [mode, setMode] = useState<Mode>("plain");
  const deferred = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isStandalone()) {
      setMode("installed");
      return;
    }

    const onInstalled = () => {
      deferred.current = null;
      setMode("installed");
    };
    window.addEventListener("appinstalled", onInstalled);

    // iOS first, and exclusively: Safari never fires `beforeinstallprompt`, so
    // the only correct help there is the Partager steps. Not listening at all,
    // rather than listening and letting the event win, keeps a browser that
    // reports an iPhone user agent while implementing the Chrome event (a
    // desktop emulator, a webview) from showing her a button an iPhone cannot
    // honour.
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
      // this visit rather than showing a button that does nothing.
      if (outcome === "dismissed") setMode("plain");
    } catch {
      setMode("plain");
    }
  }, []);

  return (
    <section aria-labelledby="install-title" className="border-t border-filet py-5">
      <h2 id="install-title" className="text-lg font-semibold text-encre">
        {heading}
      </h2>
      {mode === "installed" ? (
        <p className="mt-1 text-pierre">{t("install.installed")}</p>
      ) : (
        <>
          <p className="mt-1 text-pierre">{t("install.body")}</p>
          {mode === "prompt" ? (
            <button type="button" onClick={install} className={`${buttonClass("secondary")} mt-4`}>
              {t("install.button")}
            </button>
          ) : null}
          <details className="mt-3" open={mode === "ios" ? true : undefined}>
            <summary className="min-h-12 cursor-pointer py-3 font-medium text-feuille">{t("ios.title")}</summary>
            <p className="mt-2 text-pierre">{t("ios.body")}</p>
            <p className="mt-3 font-medium text-encre">{t("ios.note")}</p>
          </details>
        </>
      )}
    </section>
  );
}
