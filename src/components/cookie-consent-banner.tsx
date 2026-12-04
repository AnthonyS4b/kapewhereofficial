"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  acceptAllCookies,
  OPEN_COOKIE_SETTINGS_EVENT,
  readCookieConsent,
  rejectOptionalCookies,
  saveCookieConsent,
  useCookieConsent,
} from "@/lib/cookie-consent";

export default function CookieConsentBanner() {
  const { ready, consent } = useCookieConsent();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [preferences, setPreferences] = useState(true);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const onOpenSettings = () => {
      const current = readCookieConsent();
      setPreferences(current ? current.preferences : true);
      setAnalytics(current ? current.analytics : false);
      setSettingsOpen(true);
    };

    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpenSettings);
    return () => {
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpenSettings);
    };
  }, []);

  useEffect(() => {
    if (!settingsOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setSettingsOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [settingsOpen]);

  function openCustomize() {
    const current = readCookieConsent();
    setPreferences(current ? current.preferences : true);
    setAnalytics(current ? current.analytics : false);
    setSettingsOpen(true);
  }

  function handleAcceptAll() {
    acceptAllCookies();
    setSettingsOpen(false);
  }

  function handleEssentialOnly() {
    rejectOptionalCookies();
    setSettingsOpen(false);
  }

  function handleSavePreferences() {
    saveCookieConsent({ preferences, analytics });
    setSettingsOpen(false);
  }

  const showBanner = ready && consent === null && !settingsOpen;

  if (!showBanner && !settingsOpen) return null;

  return (
    <>
      {showBanner && (
        <aside
          role="region"
          aria-label="Cookie consent"
          className="pwa-bottom-safe fixed inset-x-3 z-40 mx-auto max-w-xl rounded-xl border border-espresso/18 bg-white/95 p-4 shadow-[4px_4px_0_0_rgba(35,26,18,0.1)] backdrop-blur dark:border-white/15 dark:bg-[#1c1612]/95 dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)] sm:inset-x-auto sm:left-4 sm:mx-0 sm:p-5"
        >
          <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between sm:gap-5">
            <div className="min-w-0">
              <p className="text-xs font-bold text-espresso dark:text-[#f5efe6]">
                Cookies &amp; privacy
              </p>
              <p className="mt-1 text-xs leading-5 text-espresso/75 dark:text-[#b8a998] sm:text-[13px]">
                KapeWhere uses essential cookies for Google sign-in sessions and
                asks before enabling optional preference or analytics cookies.{" "}
                <Link
                  href="/cookies"
                  className="font-semibold text-espresso underline decoration-espresso/25 underline-offset-2 transition hover:decoration-espresso dark:text-[#f5efe6] dark:decoration-white/30 dark:hover:decoration-white"
                >
                  Read our cookie policy
                </Link>
                .
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openCustomize}
                className="h-10 rounded-lg px-2.5 text-xs font-semibold text-espresso/65 underline decoration-espresso/20 underline-offset-4 transition hover:text-espresso dark:text-[#b8a998] dark:decoration-white/25 dark:hover:text-[#f5efe6] sm:h-9"
              >
                Customize
              </button>
              <button
                type="button"
                onClick={handleEssentialOnly}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-espresso/15 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/30 hover:bg-stone-50 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30 sm:h-9"
              >
                Essential only
              </button>
              <button
                type="button"
                onClick={handleAcceptAll}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 sm:h-9"
              >
                Accept all
              </button>
            </div>
          </div>
        </aside>
      )}

      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-settings-heading"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSettingsOpen(false);
          }}
          className="fixed inset-0 z-[70] flex items-end justify-center bg-espresso/40 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-espresso/12 bg-white shadow-2xl dark:border-white/14 dark:bg-[#1c1612] sm:rounded-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-espresso/10 px-5 py-4 dark:border-white/10 sm:px-6">
              <div>
                <h2
                  id="cookie-settings-heading"
                  className="font-display text-xl font-bold text-espresso dark:text-[#f5efe6]"
                >
                  Manage cookie preferences
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close cookie settings"
                className="-mr-1 -mt-1 grid size-10 shrink-0 place-items-center rounded-full text-espresso/45 transition hover:bg-espresso/5 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6] sm:size-8"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4 sm:px-6">
              <p className="text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                Choose which optional cookies KapeWhere can use. Essential
                cookies stay on so sign-in sessions and your privacy choice work
                properly.{" "}
                <Link
                  href="/cookies"
                  onClick={() => setSettingsOpen(false)}
                  className="font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2 hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                >
                  View full cookie policy
                </Link>
                .
              </p>

              {/* Essential */}
              <div className="rounded-xl border border-espresso/10 bg-stone-50/75 p-4 dark:border-white/12 dark:bg-[#251d17]">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-espresso dark:text-[#f5efe6]">
                    Essential cookies
                  </p>
                  <span className="rounded-md bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Always on
                  </span>
                </div>
                <p className="mt-1 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                  Required for Google sign-in authentication (Supabase session
                  cookies) and saving your cookie consent choice.
                </p>
              </div>

              {/* Preferences */}
              <div className="rounded-xl border border-espresso/10 bg-white p-4 dark:border-white/12 dark:bg-[#251d17]">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="cookie-toggle-preferences"
                    className="cursor-pointer text-sm font-semibold text-espresso dark:text-[#f5efe6]"
                  >
                    Preference cookies
                  </label>
                  <ToggleSwitch
                    id="cookie-toggle-preferences"
                    checked={preferences}
                    onChange={setPreferences}
                    label="Preference cookies"
                  />
                </div>
                <p className="mt-1 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                  Remembers optional map and browsing preferences such as your
                  preferred coffee corridor, radius, or travel mode.
                </p>
              </div>

              {/* Analytics */}
              <div className="rounded-xl border border-espresso/10 bg-white p-4 dark:border-white/12 dark:bg-[#251d17]">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="cookie-toggle-analytics"
                    className="cursor-pointer text-sm font-semibold text-espresso dark:text-[#f5efe6]"
                  >
                    Analytics cookies
                  </label>
                  <ToggleSwitch
                    id="cookie-toggle-analytics"
                    checked={analytics}
                    onChange={setAnalytics}
                    label="Analytics cookies"
                  />
                </div>
                <p className="mt-1 text-xs leading-5 text-espresso/65">
                  Helps us understand which neighborhoods and filters visitors
                  use most so we can prioritize cafe verifications. Never sold
                  to third parties.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-espresso/10 bg-stone-50/70 px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pb-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleEssentialOnly}
                  className="inline-flex h-10 items-center rounded-lg border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso transition hover:border-espresso/30 sm:h-9"
                >
                  Essential only
                </button>
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="inline-flex h-10 items-center rounded-lg border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso transition hover:border-espresso/30 sm:h-9"
                >
                  Accept all
                </button>
              </div>
              <button
                type="button"
                onClick={handleSavePreferences}
                className="inline-flex h-10 items-center rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 sm:h-9"
              >
                Save preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ToggleSwitch({
  id,
  checked,
  onChange,
  label,
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? "bg-espresso" : "bg-stone-300"
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block size-4 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}
