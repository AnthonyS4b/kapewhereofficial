import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock, Compass, Plus } from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import { CafeCard } from "@/components/cafe-card";
import CorridorDirectory from "@/components/corridor-directory";
import DitherBackground from "@/components/dither-background";
import FaqAccordion from "@/components/faq-accordion";
import LandingHeroSearch from "@/components/landing-hero-search";
import LandingProductPreview from "@/components/landing-product-preview";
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
      {/* 1. Dispatch Hero + Live Interactive Map Instrument */}
      <section className="relative overflow-hidden border-b border-espresso/15">
        <DitherBackground variant="hero" />
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-5 sm:pb-16 sm:pt-12 lg:pb-20 lg:pt-14">
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:items-center lg:gap-12">
            <div className="min-w-0">
              <h1 className="font-display text-[2.15rem] font-bold leading-[1.05] tracking-[-0.025em] text-espresso sm:text-5xl lg:text-[3.4rem]">
                Find a seat with Wi-Fi before you commute.
              </h1>

              <p className="mt-4 max-w-[50ch] text-base leading-7 text-espresso/75 sm:text-[17px]">
                Live Philippine opening hours, walking and driving directions,
                verified outlet access, and honest three hour stay budgets on
                one neighborhood map.
              </p>

              <LandingHeroSearch />

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-espresso/65">
                <span>Browse free without an account</span>
                <span
                  aria-hidden="true"
                  className="hidden h-3 w-px bg-espresso/20 sm:inline-block"
                />
                <span>Powered by OpenStreetMap and Valhalla</span>
              </div>
            </div>

            <div className="min-w-0">
              <LandingProductPreview cafes={cafes} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Philippine Coffee Corridors (Ruled Cartographic Index) */}
      <section className="border-b border-espresso/15 bg-[#f3ede2]/75">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso sm:text-4xl">
                Jump straight to a coffee corridor
              </h2>
              <p className="mt-2 text-sm leading-6 text-espresso/70">
                Center the live map on major Philippine study and work
                districts, or drag anywhere nationwide.
              </p>
            </div>

            <Link
              href="/cafes"
              className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-caramel-ink transition hover:text-espresso sm:self-auto"
            >
              Browse all cafes
              <ArrowRight className="size-4" />
            </Link>
          </div>

<<<<<<< HEAD
          <CorridorDirectory />
=======
          <div className="mt-7 grid grid-cols-[minmax(0,1fr)] border-y border-espresso/15 bg-cream/60 lg:grid-cols-2">
            {STARTER_AREAS.map((area, index) => (
              <Link
                key={area.name}
                href={`/explore?preset=${encodeURIComponent(area.name)}`}
                className={`group flex items-center justify-between gap-4 border-espresso/12 px-4 py-4 transition hover:bg-white sm:px-5 ${index < STARTER_AREAS.length - 1 ? "border-b" : ""
                  } ${index >= STARTER_AREAS.length - 2 ? "lg:border-b-0" : ""} ${index % 2 === 0 ? "lg:border-r" : ""
                  }`}
              >
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-bold text-espresso transition group-hover:text-caramel-ink">
                    {area.name}
                  </h3>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-espresso/65 sm:truncate">
                    {area.tagline}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden font-mono text-[11px] text-espresso/55 sm:inline">
                    {area.lat.toFixed(2)}°N, {area.lng.toFixed(2)}°E
                  </span>
                  <ArrowUpRight className="size-4 text-espresso/40 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-caramel-ink" />
                </div>
              </Link>
            ))}
          </div>
>>>>>>> 4c2c39375ab6fdec9cde281c552c4229bfd12d6e
        </div>
      </section>

      {/* 3. Featured Work-Rated Cafes (Shown when published curated cafes exist) */}
      {featuredCafes.length > 0 && (
        <section className="border-b border-espresso/15">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso sm:text-4xl">
                  Rated for deep work and study
                </h2>
                <p className="mt-2 text-sm leading-6 text-espresso/70">
                  Every curated listing breaks down Wi-Fi speed, power outlets,
                  ambient noise, and estimated three hour spend.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/explore?openNow=1"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/35"
                >
                  <Clock className="size-3.5 text-caramel" />
                  Filter open now
                </Link>
                <Link
                  href="/explore"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
                >
                  <Compass className="size-3.5 text-amber-300" />
                  Open live map
                </Link>
              </div>
            </div>

            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredCafes.map((cafe) => (
                <CafeCard
                  key={cafe.id}
                  cafe={cafe}
                  openNow={null}
                  distance={null}
                />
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
          <figure className="min-w-0">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-espresso/15 bg-latte">
              <Image
                src="/images/cafes/study-table.jpg"
                alt="Wooden cafe table by a bright window with an iced latte, laptop, and wall outlets"
                fill
                sizes="(max-width: 1024px) 100vw, 500px"
                className="object-cover"
              />
            </div>
            <figcaption className="mt-2.5 text-xs leading-5 text-espresso/60">
              Checking outlet reach, Wi-Fi speed, and late-night hours before
              you commute saves the wasted trip.
            </figcaption>
          </figure>

          <div className="min-w-0">
            <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso sm:text-4xl">
              Everything general map apps skip when you need a seat
            </h2>

            <dl className="mt-6 divide-y divide-espresso/12 border-y border-espresso/15">
              {FIELD_CHECKS.map((item) => (
                <div key={item.title} className="py-4">
                  <dt className="font-display text-base font-bold text-espresso sm:text-lg">
                    {item.title}
                  </dt>
                  <dd className="mt-1 max-w-[58ch] text-sm leading-6 text-espresso/70">
                    {item.detail}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* 5. Quick FAQ Band */}
      <section className="border-t border-espresso/15 bg-[#f3ede2]/65">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start lg:gap-12">
            <div className="min-w-0 lg:sticky lg:top-24">
              <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso sm:text-4xl">
                Common questions before you head out
              </h2>
              <p className="mt-2.5 max-w-[44ch] text-sm leading-6 text-espresso/70">
                How Manila opening hours, OpenStreetMap pins, and the 5-point
                Work Score work behind the map.
              </p>
              <Link
                href="/faq"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-caramel-ink transition hover:text-espresso"
              >
                Read all {FAQ_ITEMS.length} FAQs
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="min-w-0">
              <FaqAccordion
                items={featuredFaqs}
                showCategoryBadge={false}
                defaultOpenIds={[featuredFaqs[0]?.id ?? ""].filter(Boolean)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 6. Grounded Closing Band */}
      <section className="border-t border-espresso/15 bg-white/75">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:py-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <BrandLogo variant="mark" alt="" className="h-8 w-auto" />
            <h2 className="mt-3 font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-espresso sm:text-3xl">
              Know a reliable study spot that isn&apos;t listed yet?
            </h2>
            <p className="mt-2 text-sm leading-6 text-espresso/70">
              Use the map right away as a guest, or sign in with Google to save
              favorites across devices and submit cafe hours and socket counts
              for review.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/explore"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90"
            >
              <Compass className="size-4 text-amber-300" />
              Launch live map
            </Link>
            <Link
              href="/suggest"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-espresso/20 bg-white px-5 text-sm font-semibold text-espresso transition hover:border-espresso/40"
            >
              <Plus className="size-4 text-caramel" />
              Suggest a cafe
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
