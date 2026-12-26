"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Monitor,
  Smartphone,
} from "lucide-react";
import {
  AndroidStep1MenuMockup,
  AndroidStep2ConfirmMockup,
  DesktopInstallMockup,
  IosStep1ShareMockup,
  IosStep2AddHomeMockup,
  IosStep3ConfirmMockup,
} from "@/components/install-tutorial-mockups";

type PlatformTab = "ios" | "android" | "desktop";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

type NavigatorWithStandalone = Navigator & { standalone?: boolean };

function detectPlatform(): PlatformTab {
  if (typeof navigator === "undefined") return "ios";
  const ua = navigator.userAgent;
  if (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  ) {
    return "ios";
  }
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function checkIsStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as NavigatorWithStandalone).standalone === true
  );
}

const TABS: Array<{ id: PlatformTab; label: string; sub: string; isDesktop?: boolean }> = [
  { id: "ios", label: "iPhone & iPad", sub: "Safari" },
  { id: "android", label: "Android", sub: "Chrome" },
  { id: "desktop", label: "Desktop", sub: "Chrome / Edge", isDesktop: true },
];

export function InstallGuide() {
  const [activeTab, setActiveTab] = useState<PlatformTab>("ios");
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setActiveTab(detectPlatform());
      setInstalled(checkIsStandalone());
    }, 0);

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalled(true);
    };

    window.addEventListener(
      "beforeinstallprompt",
      onBeforeInstallPrompt as EventListener,
    );
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.clearTimeout(id);
      window.removeEventListener(
        "beforeinstallprompt",
        onBeforeInstallPrompt as EventListener,
      );
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const handleInstallClick = useCallback(async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === "accepted") {
        setInstalled(true);
      }
    } catch {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  return (
    <div className="space-y-8">
      {/* Live Status / Direct Install CTA */}
      {installed ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/75 p-4 text-sm text-emerald-950 dark:border-emerald-800/50 dark:bg-emerald-950/35 dark:text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <div>
            <p className="font-display font-bold">
              KapeWhere is already installed on this device
            </p>
            <p className="mt-0.5 text-xs leading-5 opacity-85">
              You&apos;re currently using the standalone app experience. Saved
              curated cafes stay cached for quick offline reference.
            </p>
          </div>
        </div>
      ) : deferredPrompt ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-caramel/30 bg-[#f6efe2] p-4 dark:border-amber-400/30 dark:bg-[#1e1812] sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <p className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
              Ready for one-tap install
            </p>
            <p className="mt-0.5 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
              Your browser supports direct installation — no manual menu hunting
              needed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90 active:scale-[0.98] dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
          >
            <Download className="size-4 text-amber-300 dark:text-[#14100d]" />
            Install KapeWhere now
          </button>
        </div>
      ) : null}

      {/* Platform Switcher */}
      <div
        role="tablist"
        aria-label="Choose your device"
        className="grid grid-cols-3 gap-2 rounded-2xl border border-espresso/12 bg-[#f3ede2] p-1.5 dark:border-white/12 dark:bg-[#191410]"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.isDesktop ? Monitor : Smartphone;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2.5 text-center transition touch-manipulation sm:flex-row sm:gap-2 ${
                active
                  ? "bg-white text-espresso shadow-xs ring-1 ring-espresso/10 dark:bg-[#2a221c] dark:text-[#f5efe6] dark:ring-white/12"
                  : "text-espresso/65 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
              }`}
            >
              <Icon
                className={`size-4 shrink-0 ${active ? "text-caramel dark:text-amber-400" : ""}`}
                aria-hidden="true"
              />
              <span className="text-xs font-bold leading-tight sm:text-sm">
                {tab.label}
              </span>
              <span className="hidden text-[11px] font-medium opacity-65 sm:inline">
                ({tab.sub})
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "ios" && (
        <div role="tabpanel" className="space-y-6">
          <div className="rounded-xl border border-amber-300/60 bg-amber-50/75 px-4 py-3 text-xs leading-5 text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/35 dark:text-amber-200">
            <strong>Important for iPhone &amp; iPad:</strong> Open{" "}
            <strong>kapewhere.ph</strong> directly in <strong>Safari</strong>.
            In-app browsers (Facebook, Instagram, Messenger) hide the &ldquo;Add
            to Home Screen&rdquo; option.
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            <div className="space-y-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-espresso font-mono text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                  1
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                    Tap the Share button
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    In Safari, tap the square-with-arrow Share icon centered in
                    the bottom toolbar (top bar on iPad).
                  </p>
                </div>
              </div>
              <IosStep1ShareMockup />
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-espresso font-mono text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                  2
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                    Pick &ldquo;Add to Home Screen&rdquo;
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    Scroll down inside the Share Sheet and tap{" "}
                    <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              </div>
              <IosStep2AddHomeMockup />
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-espresso font-mono text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                  3
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                    Confirm with &ldquo;Add&rdquo;
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    Keep <strong>Open as Web App</strong> toggled on (if shown)
                    and tap <strong>Add</strong> at the top right.
                  </p>
                </div>
              </div>
              <IosStep3ConfirmMockup />
            </div>
          </div>
        </div>
      )}

      {activeTab === "android" && (
        <div role="tabpanel" className="space-y-6">
          <div className="grid gap-8 md:grid-cols-2 md:px-8">
            <div className="space-y-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-espresso font-mono text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                  1
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                    Open Chrome menu &amp; tap Install
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    Tap the three vertical dots (⋮) in the top right of Chrome
                    and select <strong>Install app</strong> (some phones show{" "}
                    <strong>Add to Home screen</strong>).
                  </p>
                </div>
              </div>
              <AndroidStep1MenuMockup />
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-espresso font-mono text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                  2
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                    Tap &ldquo;Install&rdquo; to finish
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    Confirm inside the dialog. KapeWhere will be added to your
                    home screen and app drawer automatically.
                  </p>
                </div>
              </div>
              <AndroidStep2ConfirmMockup />
            </div>
          </div>
        </div>
      )}

      {activeTab === "desktop" && (
        <div role="tabpanel" className="space-y-5">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center">
            <ol className="space-y-4">
              <li className="flex items-start gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-espresso font-mono text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                  1
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                    Open KapeWhere in Chrome or Edge
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    Visit KapeWhere on macOS, Windows, or Linux using Google
                    Chrome, Microsoft Edge, or Brave.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-espresso font-mono text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                  2
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                    Click the Install icon in the address bar
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    Look for the small computer-with-down-arrow icon next to the
                    bookmark star on the right side of the URL bar.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-espresso font-mono text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                  3
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                    Click &ldquo;Install&rdquo;
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    KapeWhere opens in its own clean window and can be pinned to
                    your Dock, Taskbar, or Start menu.
                  </p>
                </div>
              </li>
            </ol>

            <DesktopInstallMockup />
          </div>
        </div>
      )}

      <p className="text-center text-[11px] leading-5 text-espresso/55 dark:text-[#b8a998]/80">
        Illustrations above are sample tutorial screenshots depicting KapeWhere.
        Button labels and icon placements may vary slightly depending on your
        phone manufacturer, OS version, or browser update.
      </p>
    </div>
  );
}
