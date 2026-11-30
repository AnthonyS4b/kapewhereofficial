"use client";

import {
  clearCookieConsent,
  openCookieSettings,
  useCookieConsent,
} from "@/lib/cookie-consent";

export function CookieSettingsTrigger({
  label = "Cookie settings",
  className = "transition hover:text-espresso",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={openCookieSettings}
      className={className}
    >
      {label}
    </button>
  );
}

export function CookiePreferencesSummary() {
  const { ready, consent } = useCookieConsent();

  const statusText = !ready
    ? "Checking your browser preferences..."
    : consent === null
      ? "Not chosen yet — only essential cookies are active."
      : consent.preferences && consent.analytics
        ? "All cookies accepted (Essential, Preferences, Analytics)."
        : !consent.preferences && !consent.analytics
          ? "Essential cookies only."
          : `Custom (${[
              "Essential",
              consent.preferences ? "Preferences" : null,
              consent.analytics ? "Analytics" : null,
            ]
              .filter(Boolean)
              .join(", ")}).`;

  const updatedLabel =
    ready && consent?.updatedAt
      ? (() => {
          const parsed = new Date(consent.updatedAt);
          if (Number.isNaN(parsed.getTime())) return null;
          return parsed.toLocaleDateString("en-PH", {
            month: "short",
            day: "numeric",
            year: "numeric",
          });
        })()
      : null;

  return (
    <div className="rounded-2xl border border-espresso/10 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
            Current choice on this device
          </p>
          <p className="mt-1.5 text-sm font-semibold text-espresso">
            {statusText}
          </p>
          {updatedLabel && (
            <p className="mt-0.5 text-xs text-espresso/55">
              Last updated {updatedLabel}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCookieSettings}
            className="inline-flex h-10 items-center rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
          >
            Manage cookie preferences
          </button>
          {ready && consent !== null && (
            <button
              type="button"
              onClick={clearCookieConsent}
              className="inline-flex h-10 items-center rounded-xl border border-espresso/15 bg-white px-3.5 text-xs font-semibold text-espresso/75 transition hover:border-espresso/30 hover:text-espresso"
            >
              Reset choice
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
