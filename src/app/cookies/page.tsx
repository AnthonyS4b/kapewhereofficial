import type { Metadata } from "next";
import Link from "next/link";
import { CookiePreferencesSummary } from "@/components/cookie-settings-trigger";
import DitherBackground from "@/components/dither-background";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description:
    "How KapeWhere uses essential cookies, optional preferences, and browser storage, plus how to manage your settings.",
};

const COOKIE_ROWS = [
  {
    name: "kapewhere_cookie_consent",
    category: "Essential",
    duration: "180 days",
    purpose:
      "Stores your cookie consent decision (essential only, all, or custom toggles) so the banner stays out of your way.",
  },
  {
    name: "sb-* (Supabase Auth)",
    category: "Essential",
    duration: "Session / refresh lifetime",
    purpose:
      "Set only when you sign in with Google. Keeps your KapeWhere session signed in so saved cafes and submissions stay synced.",
  },
] as const;

const STORAGE_ROWS = [
  {
    key: "kapewhere:saved-cafes:v1",
    storage: "localStorage",
    purpose:
      "Caches your bookmarked cafe shortlist locally for fast loading and syncs with your account when signed in.",
  },
  {
    key: "kapewhere:pending-save",
    storage: "sessionStorage",
    purpose:
      "Temporarily remembers a cafe you tried to bookmark right before completing Google sign-in.",
  },
  {
    key: "kapewhere:location-prompt-dismissed",
    storage: "localStorage",
    purpose:
      "Remembers if you dismissed the initial location prompt so it does not reopen on every visit.",
  },
] as const;

export default function CookiesPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/80 dark:border-white/12 dark:bg-[#191410]/85">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-8 sm:pb-10 sm:pt-12">
          <h1 className="font-display text-3xl font-bold leading-[1.06] tracking-[-0.025em] text-espresso dark:text-[#f5efe6] sm:text-5xl">
            How KapeWhere uses cookies.
          </h1>
          <p className="mt-2.5 max-w-[58ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998] sm:text-base sm:leading-7">
            Browsing cafes, opening hours, and walking routes works without an
            account. We keep cookies minimal and let you change your preferences
            at any time.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:py-10">
        <CookiePreferencesSummary />

        <div className="rounded-xl border border-espresso/15 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612] sm:p-6">
          <h2 className="font-display text-xl font-bold text-espresso dark:text-[#f5efe6]">
            First-party cookies
          </h2>
          <div className="mt-4 divide-y divide-espresso/10 dark:divide-white/10">
            {COOKIE_ROWS.map((row) => (
              <div
                key={row.name}
                className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-espresso dark:bg-[#251d17] dark:text-[#f5efe6]">
                      {row.name}
                    </code>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {row.category}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    {row.purpose}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-espresso/55 dark:text-[#b8a998]">
                  {row.duration}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-espresso/15 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612] sm:p-6">
          <h2 className="font-display text-xl font-bold text-espresso dark:text-[#f5efe6]">
            Other browser storage
          </h2>
          <p className="mt-1.5 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
            For convenience, KapeWhere also stores a few lightweight keys
            directly in your browser. Clearing your browser site data removes
            all of them immediately.
          </p>
          <div className="mt-4 divide-y divide-espresso/10 dark:divide-white/10">
            {STORAGE_ROWS.map((row) => (
              <div
                key={row.key}
                className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-espresso dark:bg-[#251d17] dark:text-[#f5efe6]">
                    {row.key}
                  </code>
                  <p className="mt-1.5 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    {row.purpose}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-espresso/55 dark:text-[#b8a998]">
                  {row.storage}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-espresso/15 bg-[#f4efe6] p-5 dark:border-white/14 dark:bg-[#191410] sm:p-6">
          <h2 className="font-display text-lg font-semibold text-espresso dark:text-[#f5efe6]">
            Third-party map &amp; routing services
          </h2>
          <p className="mt-1.5 text-xs leading-6 text-espresso/70 dark:text-[#b8a998]">
            Map tiles load from OpenFreeMap, live cafe points from
            OpenStreetMap, and turn-by-turn routes from Valhalla / OSRM. When
            you choose &ldquo;Open in Google Maps instead&rdquo;, you leave
            KapeWhere and Google&apos;s own cookie and privacy policies apply.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link
              href="/explore"
              className="inline-flex h-10 items-center rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
            >
              Back to map
            </Link>
            <Link
              href="/privacy"
              className="inline-flex h-10 items-center rounded-xl border border-espresso/15 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/30 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="inline-flex h-10 items-center rounded-xl border border-espresso/15 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/30 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
            >
              Terms &amp; Conditions
            </Link>
            <Link
              href="/about"
              className="inline-flex h-10 items-center rounded-xl border border-espresso/15 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/30 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
            >
              About KapeWhere
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
