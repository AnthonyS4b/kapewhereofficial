import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock, Compass, Plus } from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import { CafeCard } from "@/components/cafe-card";
import CorridorDirectory from "@/components/corridor-directory";
import DitherBackground from "@/components/dither-background";
import FaqAccordion from "@/components/faq-accordion";
import HeroPhoneDemo from "@/components/hero-phone-demo";
import LandingHeroSearch from "@/components/landing-hero-search";
import { ScrollReveal } from "@/components/scroll-reveal";
import { FAQ_ITEMS } from "@/data/faq-items";
import { getWorkScore } from "@/lib/cafes";
import { getPublishedCafes } from "@/lib/queries";

const FIELD_CHECKS = [
  {
    title: "Live Manila opening hours",
    detail:
      "Curated schedules and OpenStreetMap opening hours rules run against Asia/Manila time, catching past midnight closes and closed weekdays.",
  },
  {
    title: "Street walking and driving routes",
    detail:
      "Compare pedestrian walking time against driving time with turn by turn Valhalla steps synced straight onto the map.",
  },
  {
    title: "Five-factor work and study specs",
    detail:
      "Wi-Fi speed in Mbps, wall outlet coverage, ambient room noise, laptop policy, and an estimated three hour stay cost.",
  },
  {
    title: "Curated picks beside nationwide pins",
    detail:
      "Work rated cafes sit alongside live OpenStreetMap coffee shops across the Philippines, with moderated edits when hours shift.",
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
                Find a seat with Wi-Fi before you commute.
              </h1>

              <p className="mt-4 max-w-[50ch] text-base leading-7 text-espresso/75 dark:text-[#b8a998] sm:text-[17px]">
                Live Philippine opening hours, walking and driving directions,
                verified outlet access, and honest three hour stay budgets on
                one neighborhood map.
              </p>

              <LandingHeroSearch />

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-espresso/65 dark:text-[#b8a998]">
                <span>Browse free without an account</span>
              </div>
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
                  Center the live map on major Philippine study and work
                  districts, or drag anywhere nationwide.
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

      {/* 3. Featured Work-Rated Cafes (Shown when published curated cafes exist) */}
      {featuredCafes.length > 0 && (
        <section className="border-b border-espresso/15 dark:border-white/12">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-4xl">
                  Rated for deep work and study
                </h2>
                <p className="mt-2 text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
                  Every curated listing breaks down Wi-Fi speed, power outlets,
                  ambient noise, and estimated three hour spend.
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
                  <CafeCard
                    cafe={cafe}
                    openNow={null}
                    distance={null}
                  />
                </ScrollReveal>
              ))}
            </div>

            {hasSampleData && (
              <p className="mt-4 text-xs text-espresso/60">
                Sample curated listings shown during beta; verify live hours and
                prices before visiting.
              </p>
            )}
          </div>
        </section>
      )}

      {/* 4. Field-Guide Spread: What KapeWhere Checks */}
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
                Checking outlet reach, Wi-Fi speed, and late-night hours before
                you commute saves the wasted trip.
              </figcaption>
            </figure>
          </ScrollReveal>

          <ScrollReveal delayMs={70} className="min-w-0">
            <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-4xl">
              Everything general map apps skip when you need a seat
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
                How Manila opening hours, OpenStreetMap pins, and the 5-point
                Work Score work behind the map.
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

      {/* 6. Grounded Closing Band */}
      <section className="border-t border-espresso/15 bg-white/75 dark:border-white/12 dark:bg-[#1c1612]/80">
        <ScrollReveal className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:py-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <BrandLogo variant="mark" alt="" className="h-8 w-auto" />
            <h2 className="mt-3 font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-3xl">
              Know a reliable study spot that isn&apos;t listed yet?
            </h2>
            <p className="mt-2 text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
              Use the map right away as a guest, or sign in with Google to save
              favorites across devices and submit cafe hours and socket counts
              for review.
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
        </ScrollReveal>
      </section>
    </>
  );
}
