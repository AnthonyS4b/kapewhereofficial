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
      <section className="relative overflow-hidden border-b border-espresso/10">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto max-w-4xl px-4 pb-10 pt-10 sm:pb-12 sm:pt-14">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
            Privacy &amp; cookies
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold leading-tight tracking-tight text-espresso sm:text-5xl">
            How KapeWhere uses cookies.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-espresso/70">
            Browsing cafes, opening hours, and walking routes works without an
            account. We keep cookies minimal and let you change your preferences
            at any time.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:py-10">
        <CookiePreferencesSummary />

        <div className="rounded-2xl border border-espresso/10 bg-white p-5 shadow-xs sm:p-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
            Cookies we use
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-espresso">
            First-party cookies
          </h2>
          <div className="mt-4 divide-y divide-espresso/10">
            {COOKIE_ROWS.map((row) => (
              <div
                key={row.name}
                className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-espresso">
                      {row.name}
                    </code>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      {row.category}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-espresso/70">
                    {row.purpose}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-espresso/55">
                  {row.duration}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-espresso/10 bg-white p-5 shadow-xs sm:p-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
            Local browser storage
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-espresso">
            Other browser storage
          </h2>
          <p className="mt-1.5 text-xs leading-5 text-espresso/65">
            For convenience, KapeWhere also stores a few lightweight keys
            directly in your browser. Clearing your browser site data removes
            all of them immediately.
          </p>
          <div className="mt-4 divide-y divide-espresso/10">
            {STORAGE_ROWS.map((row) => (
              <div
                key={row.key}
                className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-espresso">
                    {row.key}
                  </code>
                  <p className="mt-1.5 text-xs leading-5 text-espresso/70">
                    {row.purpose}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-espresso/55">
                  {row.storage}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-espresso/10 bg-[#f4efe6] p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-espresso">
            Third-party map &amp; routing services
          </h2>
          <p className="mt-1.5 text-xs leading-6 text-espresso/70">
            Map tiles load from OpenFreeMap, live cafe points from
            OpenStreetMap, and turn-by-turn routes from Valhalla / OSRM. When
            you choose &ldquo;Open in Google Maps instead&rdquo;, you leave
            KapeWhere and Google&apos;s own cookie and privacy policies apply.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link
              href="/explore"
              className="inline-flex h-10 items-center rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
            >
              Back to map
            </Link>
            <Link
              href="/privacy"
              className="inline-flex h-10 items-center rounded-xl border border-espresso/15 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/30"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="inline-flex h-10 items-center rounded-xl border border-espresso/15 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/30"
            >
              Terms &amp; Conditions
            </Link>
            <Link
              href="/about"
              className="inline-flex h-10 items-center rounded-xl border border-espresso/15 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/30"
            >
              About KapeWhere
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
