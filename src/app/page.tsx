import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, Compass, Plus, ShieldCheck } from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import { CafeCard } from "@/components/cafe-card";
import CorridorDirectory from "@/components/corridor-directory";
import DitherBackground from "@/components/dither-background";
import FaqAccordion from "@/components/faq-accordion";
import HeroPhoneDemo from "@/components/hero-phone-demo";
import LandingHeroSearch from "@/components/landing-hero-search";
import { ScrollReveal } from "@/components/scroll-reveal";
import { FAQ_ITEMS } from "@/data/faq-items";
import { PH_COFFEE_CORRIDORS } from "@/lib/areas";
import {
  getWorkScore,
  hoursLabel,
  noiseLabel,
  outletLabel,
  verifiedLabel,
} from "@/lib/cafes";
import { getPublishedCafes } from "@/lib/queries";

const FIELD_CHECKS = [
  {
    title: "Live Manila opening hours",
    detail:
      "Curated schedules and OpenStreetMap opening hours rules run against Asia/Manila time, catching past midnight closes and closed weekdays.",
  },
  {
    title: "Room vibe, noise, and seating",
    detail:
      "Know upfront if a cafe is quiet for reading, lively for catching up, air-conditioned, or open-air before choosing a spot.",
  },
  {
    title: "Honest three-hour stay budgets",
    detail:
      "See realistic stay costs alongside Wi-Fi speed in Mbps and wall outlet reach when you plan to linger.",
  },
  {
    title: "Curated picks beside nationwide pins",
    detail:
      "Rated neighborhood favorites sit alongside live OpenStreetMap coffee shops across the Philippines, updated by real visitors.",
  },
] as const;

const SCORE_WEIGHTS = [
  { label: "Wi-Fi speed", weight: "25%" },
  { label: "Power outlets", weight: "25%" },
  { label: "Room noise", weight: "20%" },
  { label: "Laptop & stay policy", weight: "15%" },
  { label: "Time limit", weight: "10%" },
  { label: "Drink & stay value", weight: "5%" },
] as const;

const MODERATION_STEPS = [
  {
    step: "01",
    title: "Share what changed",
    detail: "Submit new hours, room vibe, outlet reach, or a missing cafe in under two minutes.",
  },
  {
    step: "02",
    title: "Moderator verification",
    detail: "Every edit is reviewed against social links, menus, and Asia/Manila schedules.",
  },
  {
    step: "03",
    title: "Track in your account",
    detail: "Signed-in contributors see live pending and approved status inside My Account.",
  },
] as const;

export default async function LandingPage() {
  const cafes = await getPublishedCafes();
  const featuredCafes = [...cafes]
    .sort((a, b) => getWorkScore(b).score - getWorkScore(a).score)
    .slice(0, 3);
  const featuredFaqs = FAQ_ITEMS.filter((item) => item.featured);
  const hasSampleData = featuredCafes.some((cafe) => cafe.isSample);

  return (
    <>
      {/* 1. Dispatch Hero + Hand-Held App Demo */}
      <section className="relative overflow-hidden border-b border-espresso/15 dark:border-white/12">
        <DitherBackground variant="hero" />
        <div className="relative mx-auto max-w-6xl px-4 pb-0 pt-6 sm:pt-10 lg:pt-8">
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:items-center lg:gap-8">
            <div className="min-w-0 pb-2 lg:py-14">
              <h1 className="font-display text-[2.15rem] font-bold leading-[1.05] tracking-[-0.025em] text-espresso dark:text-[#f5efe6] sm:text-5xl lg:text-[3.4rem]">
                Find the right cafe before you go.
              </h1>

              <p className="mt-4 max-w-[50ch] text-base leading-7 text-espresso/75 dark:text-[#b8a998] sm:text-[17px]">
                Live Philippine opening hours, room vibe, Wi-Fi, outlets,
                seating, and honest three-hour stay budgets on one neighborhood
                map.
              </p>

              <LandingHeroSearch />

              <dl className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-espresso/12 pt-4 text-xs text-espresso/70 dark:border-white/12 dark:text-[#b8a998]">
                <div className="flex items-center gap-1.5">
                  <dt className="font-mono font-semibold text-espresso dark:text-[#f5efe6]">
                    {PH_COFFEE_CORRIDORS.length}
                  </dt>
                  <dd>Philippine areas</dd>
                </div>
                <span aria-hidden="true" className="h-3 w-px bg-espresso/20 dark:bg-white/20" />
                <div>
                  <dd>Live Manila opening hours</dd>
                </div>
                <span aria-hidden="true" className="h-3 w-px bg-espresso/20 dark:bg-white/20" />
                <div>
                  <dd>Free without an account</dd>
                </div>
              </dl>
            </div>

            <div className="min-w-0 self-end">
              <HeroPhoneDemo />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Philippine Coffee Corridors (Ruled Cartographic Index) */}
      <section
        id="corridors"
        className="scroll-mt-20 border-b border-espresso/15 bg-[#f3ede2]/75 dark:border-white/12 dark:bg-[#191410]/85"
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <ScrollReveal>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-4xl">
                  Jump straight to a coffee corridor
                </h2>
                <p className="mt-2 text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
                  Center the live map on major Philippine coffee neighborhoods,
                  or pan anywhere nationwide.
                </p>
              </div>

              <Link
                href="/cafes"
                className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300 sm:self-auto"
              >
                Browse all cafes
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </ScrollReveal>

          <CorridorDirectory />
        </div>
      </section>

      {/* 3. Featured Rated Cafes + Pin Key & Rubric Transparency */}
      {featuredCafes.length > 0 && (
        <section className="border-b border-espresso/15 dark:border-white/12">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-4xl">
                  Rated on vibe, seats, and value
                </h2>
                <p className="mt-2 text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
                  Every featured listing shows room noise, seating, live hours,
                  Wi-Fi, power outlets, and estimated three-hour spend.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/explore?openNow=1"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/35 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30"
                >
                  <Clock className="size-3.5 text-caramel dark:text-amber-400" />
                  Filter open now
                </Link>
                <Link
                  href="/explore"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
                >
                  <Compass className="size-3.5 text-amber-300 dark:text-[#14100d]" />
                  Open live map
                </Link>
              </div>
            </div>

            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredCafes.map((cafe, index) => (
                <ScrollReveal key={cafe.id} delayMs={index * 60}>
                  <CafeCard cafe={cafe} openNow={null} distance={null} />
                </ScrollReveal>
              ))}
            </div>

            {/* Pin Legend & Transparent Scoring Breakdown */}
            <ScrollReveal className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-5 rounded-xl border border-espresso/15 bg-[#faf7f2]/85 p-5 dark:border-white/14 dark:bg-[#191410] lg:grid-cols-2 lg:gap-8 lg:p-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-caramel-ink dark:text-amber-400">
                  Two pin layers on one map
                </p>
                <ul className="mt-3 space-y-3">
                  <li className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-1 size-3.5 shrink-0 rounded-full border-2 border-white bg-espresso shadow-xs dark:border-[#191410] dark:bg-amber-400"
                    />
                    <p className="text-xs leading-5 text-espresso/75 dark:text-[#b8a998]">
                      <strong className="font-semibold text-espresso dark:text-[#f5efe6]">
                        Curated spots:
                      </strong>{" "}
                      verified room noise, seating, opening schedule, Wi-Fi Mbps,
                      outlet reach, and stay budget. Never sponsored.
                    </p>
                  </li>
                  <li className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-1 size-3.5 shrink-0 rounded-full border-2 border-[#8a735c] bg-cream shadow-xs"
                    />
                    <p className="text-xs leading-5 text-espresso/75 dark:text-[#b8a998]">
                      <strong className="font-semibold text-espresso dark:text-[#f5efe6]">
                        OpenStreetMap pins:
                      </strong>{" "}
                      live nationwide cafe coverage around your selected area,
                      ready for visitor updates anytime.
                    </p>
                  </li>
                </ul>
              </div>

              <div className="border-t border-espresso/12 pt-4 dark:border-white/12 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-caramel-ink dark:text-amber-400">
                    Open 100-point rating rubric
                  </p>
                  <Link
                    href="/about"
                    className="text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                  >
                    Full rubric
                  </Link>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                  {SCORE_WEIGHTS.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg border border-espresso/10 bg-white/80 px-2.5 py-2 dark:border-white/10 dark:bg-[#251d17]"
                    >
                      <dt className="text-[11px] text-espresso/70 dark:text-[#b8a998]">
                        {item.label}
                      </dt>
                      <dd className="mt-0.5 font-mono text-xs font-bold text-espresso dark:text-[#f5efe6]">
                        {item.weight}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </ScrollReveal>

            {hasSampleData && (
              <p className="mt-4 text-xs text-espresso/60 dark:text-[#b8a998]">
                Sample curated listings shown during beta; verify live hours and
                prices before visiting.
              </p>
            )}
          </div>
        </section>
      )}

      {/* 4. Field-Guide Spread + Freshness Ledger */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-12">
          <ScrollReveal className="min-w-0">
            <figure>
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-espresso/15 bg-latte dark:border-white/14 dark:bg-[#251d17]">
                <Image
                  src="/images/cafes/study-table.jpg"
                  alt="Wooden cafe table by a bright window with an iced latte, laptop, and wall outlets"
                  fill
                  sizes="(max-width: 1024px) 100vw, 500px"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-2.5 text-xs leading-5 text-espresso/60 dark:text-[#b8a998]">
                Checking live hours, noise level, and seating ahead of time
                prevents surprises when you arrive.
              </figcaption>
            </figure>

            {featuredCafes.length > 0 && (
              <div className="mt-6 rounded-xl border border-espresso/15 bg-white/80 p-4 dark:border-white/14 dark:bg-[#1c1612]">
                <div className="flex items-center justify-between gap-2 border-b border-espresso/10 pb-2.5 dark:border-white/10">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                    <CheckCircle2
                      className="size-3.5 text-emerald-700 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    {hasSampleData ? "Listing check ledger (beta)" : "Recently checked listings"}
                  </span>
                  <span className="font-mono text-[10px] text-espresso/55 dark:text-[#b8a998]">
                    Asia/Manila
                  </span>
                </div>
                <ul className="mt-2.5 divide-y divide-espresso/10 dark:divide-white/10">
                  {featuredCafes.map((cafe) => (
                    <li
                      key={cafe.id}
                      className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/cafes/${cafe.slug}`}
                          className="block truncate text-xs font-semibold text-espresso transition hover:text-caramel-ink dark:text-[#f5efe6] dark:hover:text-amber-400"
                        >
                          {cafe.name}
                        </Link>
                        <p className="truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
                          {hoursLabel(cafe)} / {noiseLabel(cafe.noiseLevel)} /{" "}
                          {outletLabel(cafe.outletCoverage)}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-espresso/55 dark:text-[#b8a998]">
                        {verifiedLabel(cafe.verifiedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </ScrollReveal>

          <ScrollReveal delayMs={70} className="min-w-0">
            <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-4xl">
              Details general maps skip before you go
            </h2>

            <dl className="mt-6 divide-y divide-espresso/12 border-y border-espresso/15 dark:divide-white/12 dark:border-white/15">
              {FIELD_CHECKS.map((item) => (
                <div key={item.title} className="py-4">
                  <dt className="font-display text-base font-bold text-espresso dark:text-[#f5efe6] sm:text-lg">
                    {item.title}
                  </dt>
                  <dd className="mt-1 max-w-[58ch] text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
                    {item.detail}
                  </dd>
                </div>
              ))}
            </dl>
          </ScrollReveal>
        </div>
      </section>

      {/* 5. Quick FAQ Band */}
      <section className="border-t border-espresso/15 bg-[#f3ede2]/65 dark:border-white/12 dark:bg-[#191410]/75">
        <ScrollReveal className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start lg:gap-12">
            <div className="min-w-0 lg:sticky lg:top-24">
              <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-4xl">
                Common questions before you head out
              </h2>
              <p className="mt-2.5 max-w-[44ch] text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
                How Manila opening hours, OpenStreetMap pins, and KapeWhere
                ratings work behind the map.
              </p>
              <Link
                href="/faq"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
              >
                Read all {FAQ_ITEMS.length} FAQs
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="min-w-0">
              <FaqAccordion
                items={featuredFaqs}
                showCategoryBadge={false}
                singleExpand
                defaultOpenIds={[featuredFaqs[0]?.id ?? ""].filter(Boolean)}
              />
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* 6. Grounded Closing Band + Moderation Transparency */}
      <section className="border-t border-espresso/15 bg-white/75 dark:border-white/12 dark:bg-[#1c1612]/80">
        <ScrollReveal className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <BrandLogo variant="mark" alt="" className="h-8 w-auto" />
              <h2 className="mt-3 font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-3xl">
                Keep your neighborhood cafe map accurate
              </h2>
              <p className="mt-2 text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
                Browse freely as a guest, or sign in with Google to save
                favorites across devices and submit hours, seating, or vibe
                updates for review.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/explore"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
              >
                <Compass className="size-4 text-amber-300 dark:text-[#14100d]" />
                Launch live map
              </Link>
              <Link
                href="/suggest"
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-espresso/20 bg-white px-5 text-sm font-semibold text-espresso transition hover:border-espresso/40 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
              >
                <Plus className="size-4 text-caramel dark:text-amber-400" />
                Suggest a cafe
              </Link>
            </div>
          </div>

          <div className="mt-8 border-t border-espresso/12 pt-6 dark:border-white/12">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-espresso/75 dark:text-[#b8a998]">
              <ShieldCheck
                className="size-3.5 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>How community edits get reviewed</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {MODERATION_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-espresso/12 bg-[#faf7f2]/75 p-4 dark:border-white/12 dark:bg-[#251d17]/75"
                >
                  <span className="font-mono text-[11px] font-semibold text-caramel-ink dark:text-amber-400">
                    {item.step}
                  </span>
                  <h3 className="mt-1 font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>
      </section>
    </>
  );
}
