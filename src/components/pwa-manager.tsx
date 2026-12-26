"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RefreshCw, Share2, X } from "lucide-react";
import { useOffline } from "next/offline";
import { useCookieConsent } from "@/lib/cookie-consent";
import { useSavedCafes } from "@/lib/saved-cafes";

const INSTALL_DISMISS_KEY = "kapewhere:pwa-install-dismissed";
const WARM_CACHE_KEY = "kapewhere:pwa-warm-cache";
const INSTALL_DISMISS_MS = 14 * 24 * 60 * 60 * 1000;
const WARM_CACHE_INTERVAL_MS = 60 * 60 * 1000;
const MAX_WARMED_CAFES = 12;

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

type NavigatorWithStandalone = Navigator & { standalone?: boolean };

export default function PwaManager() {
  const savedCafes = useSavedCafes();
  const isOffline = useOffline();
  const cookieConsent = useCookieConsent();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosInstall, setShowIosInstall] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [showUpdate, setShowUpdate] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const reloadingRef = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    let disposed = false;
    let registration: ServiceWorkerRegistration | undefined;

    const showWaitingWorker = (worker: ServiceWorker | null) => {
      if (disposed || !worker || !navigator.serviceWorker.controller) return;
      setWaitingWorker(worker);
      setShowUpdate(true);
    };

    const watchRegistration = (nextRegistration: ServiceWorkerRegistration) => {
      if (nextRegistration.waiting) {
        showWaitingWorker(nextRegistration.waiting);
      }

      nextRegistration.addEventListener("updatefound", () => {
        const worker = nextRegistration.installing;
        if (!worker) return;

        worker.addEventListener("statechange", () => {
          if (worker.state === "installed") {
            showWaitingWorker(worker);
          }
        });
      });
    };

    const onControllerChange = () => {
      if (reloadingRef.current) {
        window.location.reload();
      }
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange,
    );

    void navigator.serviceWorker
      .register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      })
      .then((nextRegistration) => {
        if (disposed) return;
        registration = nextRegistration;
        watchRegistration(nextRegistration);
      })
      .catch(() => {
        // Service workers are unavailable in some private or insecure contexts.
      });

    const checkForUpdate = () => {
      if (!registration || document.visibilityState !== "visible") return;
      void registration.update().catch(() => {
        // A failed update check is fine; the next visible/periodic check retries.
      });
    };

    const updateInterval = window.setInterval(
      checkForUpdate,
      60 * 60 * 1000,
    );

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") checkForUpdate();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      disposed = true;
      window.clearInterval(updateInterval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange,
      );
    };
  }, []);

  useEffect(() => {
    if (isRunningStandalone()) return;

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      if (wasInstallPromptDismissed()) return;

      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setShowIosInstall(false);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosInstall(false);
    };

    window.addEventListener(
      "beforeinstallprompt",
      onBeforeInstallPrompt as EventListener,
    );
    window.addEventListener("appinstalled", onAppInstalled);

    let iosHintTimer: number | undefined;
    if (isIosDevice() && !wasInstallPromptDismissed()) {
      iosHintTimer = window.setTimeout(() => {
        setShowIosInstall(true);
      }, 4000);
    }

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        onBeforeInstallPrompt as EventListener,
      );
      window.removeEventListener("appinstalled", onAppInstalled);
      if (iosHintTimer) window.clearTimeout(iosHintTimer);
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (isOffline || !("serviceWorker" in navigator)) return;

    const urls = [
      ...new Set(
        savedCafes
          .filter((cafe) => cafe.kind === "curated" && cafe.slug)
          .map((cafe) => `/cafes/${encodeURIComponent(cafe.slug as string)}`),
      ),
    ].slice(0, MAX_WARMED_CAFES);

    if (urls.length === 0) return;

    const signature = urls.join("|");
    try {
      const raw = window.sessionStorage.getItem(WARM_CACHE_KEY);
      if (raw) {
        const previous = JSON.parse(raw) as {
          signature?: string;
          at?: number;
        };
        if (
          previous.signature === signature &&
          typeof previous.at === "number" &&
          Date.now() - previous.at < WARM_CACHE_INTERVAL_MS
        ) {
          return;
        }
      }
    } catch {
      // Session storage may be unavailable; warming can still proceed.
    }

    void navigator.serviceWorker.ready
      .then((registration) => {
        const worker = registration.active;
        if (!worker) return;

        worker.postMessage({ type: "CACHE_URLS", urls });
        try {
          window.sessionStorage.setItem(
            WARM_CACHE_KEY,
            JSON.stringify({ signature, at: Date.now() }),
          );
        } catch {
          // Ignore storage quota / private mode failures.
        }
      })
      .catch(() => {
        // Warm-up is best effort.
      });
  }, [isOffline, savedCafes]);

  useEffect(() => {
    if (!isOffline) return;

    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a");
      if (!anchor) return;

      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      if (anchor.getAttribute("rel")?.split(/\s+/).includes("external")) {
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;
      if (url.protocol !== "http:" && url.protocol !== "https:") return;

      const current = window.location;
      if (
        url.pathname === current.pathname &&
        url.search === current.search &&
        url.hash
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      window.location.assign(url.href);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [isOffline]);

  const dismissInstallPrompt = useCallback(() => {
    try {
      window.localStorage.setItem(
        INSTALL_DISMISS_KEY,
        String(Date.now() + INSTALL_DISMISS_MS),
      );
    } catch {
      // Ignore storage failures; the prompt still hides for this visit.
    }

    setDeferredPrompt(null);
    setShowIosInstall(false);
  }, []);

  const installApp = useCallback(async () => {
    if (!deferredPrompt) return;

    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      setShowIosInstall(false);

      if (choice.outcome === "dismissed") {
        dismissInstallPrompt();
      }
    } catch {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt, dismissInstallPrompt]);

  const reloadForUpdate = useCallback(() => {
    if (!waitingWorker || reloadingRef.current) return;

    reloadingRef.current = true;
    setIsRefreshing(true);
    waitingWorker.postMessage({ type: "SKIP_WAITING" });

    // If controllerchange does not fire (for example, the worker stalled),
    // still let the user out of the waiting state.
    window.setTimeout(() => {
      if (reloadingRef.current) window.location.reload();
    }, 4000);
  }, [waitingWorker]);

  const cookieBannerVisible =
    cookieConsent.ready && cookieConsent.consent === null;
  const canShowInstall =
    !isOffline &&
    !cookieBannerVisible &&
    !isRunningStandalone() &&
    (Boolean(deferredPrompt) || showIosInstall);

  if (isOffline) return null;

  return (
    <>
      {showUpdate && waitingWorker ? (
        <div className="pwa-bottom-safe pointer-events-none fixed inset-x-3 z-[45] flex justify-center sm:inset-x-auto sm:right-4 sm:justify-end">
          <div
            role="status"
            aria-live="polite"
            className="kw-sheet-enter pointer-events-auto w-full max-w-sm rounded-2xl border border-white/10 bg-espresso p-4 text-cream shadow-2xl dark:border-white/15 dark:bg-[#1c1612]"
          >
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-amber-300 dark:bg-amber-400/15 dark:text-amber-400">
                <RefreshCw className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold">
                  A new KapeWhere is ready
                </p>
                <p className="mt-1 text-xs leading-5 text-cream/70 dark:text-[#b8a998]">
                  Refresh once to load the latest cafe pages and fixes. The
                  update won&apos;t interrupt you until you tap refresh.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUpdate(false)}
                aria-label="Dismiss update notice"
                className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-lg text-cream/55 transition hover:bg-white/10 hover:text-cream"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={reloadForUpdate}
              disabled={isRefreshing}
              className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-cream text-xs font-bold text-espresso transition hover:bg-white disabled:cursor-wait disabled:opacity-70 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
            >
              <RefreshCw
                className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              {isRefreshing ? "Refreshing..." : "Refresh KapeWhere"}
            </button>
          </div>
        </div>
      ) : canShowInstall ? (
        <div className="pwa-bottom-safe pointer-events-none fixed inset-x-3 z-[45] flex justify-center sm:inset-x-auto sm:right-4 sm:justify-end">
          <div
            role="region"
            aria-label="Install KapeWhere"
            className="kw-sheet-enter pointer-events-auto w-full max-w-sm rounded-2xl border border-espresso/12 bg-white p-4 shadow-2xl dark:border-white/15 dark:bg-[#1c1612]"
          >
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-100/80 text-caramel dark:bg-amber-400/15 dark:text-amber-400">
                {showIosInstall ? (
                  <Share2 className="size-4" />
                ) : (
                  <Download className="size-4" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                  Keep KapeWhere one tap away
                </p>
                <p className="mt-1 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                  Install for a full-screen app, faster launches, and your saved
                  curated cafes offline.
                </p>
              </div>
              <button
                type="button"
                onClick={dismissInstallPrompt}
                aria-label="Dismiss install prompt"
                className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-lg text-espresso/40 transition hover:bg-espresso/5 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
              >
                <X className="size-3.5" />
              </button>
            </div>

            {showIosInstall ? (
              <div className="mt-3 space-y-2">
                <p className="flex items-start gap-2 rounded-xl bg-stone-50 px-3 py-2.5 text-xs leading-5 text-espresso/70 dark:bg-[#251d17] dark:text-[#b8a998]">
                  <Share2 className="mt-0.5 size-3.5 shrink-0 text-caramel dark:text-amber-400" />
                  <span>
                    In Safari, tap <strong>Share</strong>, then{" "}
                    <strong>Add to Home Screen</strong>.
                  </span>
                </p>
                <Link
                  href="/install"
                  onClick={() => setShowIosInstall(false)}
                  className="inline-flex w-full items-center justify-center rounded-lg border border-espresso/12 px-3 py-1.5 text-xs font-semibold text-caramel-ink transition hover:bg-stone-50 dark:border-white/12 dark:text-amber-400 dark:hover:bg-[#251d17]"
                >
                  See step-by-step guide with screenshots
                </Link>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => void installApp()}
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-espresso text-xs font-bold text-cream transition active:scale-[0.98] hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
                >
                  <Download className="size-3.5 text-amber-300 dark:text-[#14100d]" />
                  Install app
                </button>
                <Link
                  href="/install"
                  onClick={() => setDeferredPrompt(null)}
                  className="block text-center text-[11px] font-semibold text-caramel-ink underline-offset-2 hover:underline dark:text-amber-400"
                >
                  See install guide with screenshots
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

function isRunningStandalone() {
  if (typeof window === "undefined") return false;
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  return standalone || (navigator as NavigatorWithStandalone).standalone === true;
}

function isIosDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function wasInstallPromptDismissed() {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(INSTALL_DISMISS_KEY);
    if (!raw) return false;
    const until = Number(raw);
    if (!Number.isFinite(until)) return false;
    if (until > Date.now()) return true;
    window.localStorage.removeItem(INSTALL_DISMISS_KEY);
  } catch {
    // Treat storage failures as not dismissed.
  }
  return false;
}
