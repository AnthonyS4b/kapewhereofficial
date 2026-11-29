import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Bookmark,
  Clock,
  Compass,
  Info,
  MapPin,
  Navigation,
  Plug,
  Plus,
  ShieldCheck,
  Volume2,
  Wifi,
} from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import { CafeCard } from "@/components/cafe-card";
import DitherBackground from "@/components/dither-background";
import LandingHeroSearch from "@/components/landing-hero-search";
import LandingProductPreview from "@/components/landing-product-preview";
import { STARTER_AREAS } from "@/lib/areas";
import { getWorkScore } from "@/lib/cafes";
import { getPublishedCafes } from "@/lib/queries";

const PROOF_METRICS = [
  {
    mono: "Asia/Manila",
    label: "Live open-now schedule checks",
  },
  {
    mono: "Walk + Drive",
    label: "In-app Valhalla turn-by-turn routes",
  },
  {
    mono: "5-Factor Score",
    label: "Wi-Fi, outlets, noise, comfort & 3-hr cost",
  },
  {
    mono: "OSM + Curated",
    label: "Verified study cafes + nationwide coffee pins",
  },
] as const;

const STEPS = [
  {
    step: "01",
    title: "Share GPS or pick a coffee corridor",
    body: "Start from your live street corner or jump straight into Makati, BGC, Katipunan, Taft, Dasmariñas, or Cebu IT Park.",
    image: "/images/cafes/sunny-corner.jpg",
    alt: "Warm sunlit cafe corner with wooden tables",
  },
  {
    step: "02",
    title: "Filter for the session you actually need",
    body: "Toggle Open now, Fast Wi-Fi, Outlets, Quiet rooms, Aircon, or Under ₱250 for 3 hours — no reading 40 vague reviews.",
    image: "/images/cafes/study-table.jpg",
    alt: "Study table setup at a neighborhood coffee shop",
  },
  {
    step: "03",
    title: "Follow the walking route & save favorites",
    body: "Get step-by-step directions right on the map, bookmark spots to your Google shortlist, and suggest edits when hours change.",
    image: "/images/cafes/espresso-bar.jpg",
    alt: "Barista pouring espresso behind a neighborhood coffee bar",
  },
] as const;

export default async function LandingPage() {
  const cafes = await getPublishedCafes();
  const featuredCafes = [...cafes]
    .sort((a, b) => getWorkScore(b).score - getWorkScore(a).score)
    .slice(0, 3);
  const hasSampleData = featuredCafes.some((cafe) => cafe.isSample);

  return (
    <>
      {/* 1. Editorial Hero + Live Search + Interactive Product Window */}
      <section className="relative overflow-hidden border-b border-espresso/10">
        <DitherBackground variant="hero" />
        <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-8 sm:pb-16 sm:pt-12 lg:pb-20 lg:pt-14">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-10">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-espresso/15 bg-white/85 px-3 py-1 text-[11px] font-semibold text-espresso/80 shadow-2xs backdrop-blur">
                <BrandLogo variant="mark" alt="" className="h-4 w-auto" />
                <span>Philippines Cafe &amp; Study Spot Guide</span>
                <span className="text-espresso/25">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-800">
                  <span className="size-1.5 rounded-full bg-emerald-600" />
                  Beta
                </span>
              </div>

              <h1 className="mt-4 font-display text-4xl font-bold leading-[1.04] tracking-tight text-espresso sm:text-5xl lg:text-[3.35rem]">
                Find a cafe{" "}
                <span className="text-caramel">worth the trip</span> before you
                leave.
              </h1>

              <p className="mt-3.5 max-w-xl text-base leading-7 text-espresso/70 sm:text-[17px]">
                Live Philippine opening hours, walking and driving directions,
                verified Wi-Fi &amp; outlet checks, and honest 3-hour stay
                costs — built onto one calm, fast neighborhood map.
              </p>

              <LandingHeroSearch />

              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-espresso/60">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-caramel" />
                  Free to browse — no login wall
                </span>
                <span className="hidden text-espresso/25 sm:inline">·</span>
                <span>OpenFreeMap + OpenStreetMap + Valhalla</span>
              </div>
            </div>

            <div className="lg:pl-2">
              <LandingProductPreview cafes={cafes} />
            </div>
          </div>

          {/* Proof & Capability Strip */}
          <dl className="mt-10 grid grid-cols-2 gap-3 border-t border-espresso/10 pt-7 sm:mt-12 lg:grid-cols-4">
            {PROOF_METRICS.map((item) => (
              <div
                key={item.mono}
                className="rounded-2xl border border-espresso/10 bg-white/80 px-4 py-3.5 backdrop-blur"
              >
                <dt className="font-mono text-xs font-semibold text-caramel-ink sm:text-sm">
                  {item.mono}
                </dt>
                <dd className="mt-1 text-xs leading-5 text-espresso/70">
                  {item.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 2. Core Product Pillars (Bento Showcase) */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
              Why KapeWhere
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-bold leading-tight tracking-tight text-espresso sm:text-4xl">
              Everything general map apps skip when you need a seat.
            </h2>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-caramel-ink transition hover:text-espresso"
          >
            Open interactive explorer
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <div className="mt-7 grid gap-4 md:grid-cols-12">
          {/* Pillar 1: Live Open Hours */}
          <article className="flex flex-col justify-between rounded-2xl border border-espresso/10 bg-white p-6 shadow-xs md:col-span-7">
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-amber-100/80 text-caramel">
                  <Clock className="size-5" />
                </span>
                <span className="font-mono text-[11px] font-medium text-espresso/50">
                  UTC+08:00 · PHT
                </span>
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-espresso sm:text-2xl">
                Real-time Philippine opening hours
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-espresso/70">
                Curated schedules and OpenStreetMap{" "}
                <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs text-espresso/85">
                  opening_hours
                </code>{" "}
                rules are evaluated against local Manila time, including
                late-night past-midnight closes and closed weekdays.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-espresso/8 bg-stone-50/80 p-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                <span className="size-1.5 rounded-full bg-emerald-600" />
                Open now · until 11:00 PM
              </span>
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                24 hours · Daily
              </span>
              <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800">
                Closed · Opens 7:00 AM
              </span>
            </div>
          </article>

          {/* Pillar 2: In-App Directions */}
          <article className="flex flex-col justify-between rounded-2xl border border-espresso/10 bg-white p-6 shadow-xs md:col-span-5">
            <div>
              <span className="grid size-10 place-items-center rounded-xl bg-amber-100/80 text-caramel">
                <Navigation className="size-5" />
              </span>
              <h3 className="mt-4 font-display text-xl font-bold text-espresso">
                Walking &amp; driving routes in one tap
              </h3>
              <p className="mt-2 text-sm leading-6 text-espresso/70">
                Compare actual street walking distance against driving time with
                turn-by-turn Valhalla maneuvers synced directly to the map — plus
                commute notes for LRT/MRT stops.
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between rounded-xl border border-espresso/8 bg-stone-50/80 px-3.5 py-2.5">
              <div>
                <p className="font-mono text-xs font-bold text-espresso">
                  620 m · 8 min walk
                </p>
                <p className="text-[11px] text-espresso/60">
                  Pedestrian &amp; auto profiles
                </p>
              </div>
              <span className="rounded-lg bg-espresso px-2.5 py-1 text-[11px] font-semibold text-cream">
                Step-by-step
              </span>
            </div>
          </article>

          {/* Pillar 3: Honest Work & Study Specs */}
          <article className="flex flex-col justify-between rounded-2xl border border-espresso/10 bg-white p-6 shadow-xs md:col-span-5">
            <div>
              <span className="grid size-10 place-items-center rounded-xl bg-amber-100/80 text-caramel">
                <Plug className="size-5" />
              </span>
              <h3 className="mt-4 font-display text-xl font-bold text-espresso">
                Honest study &amp; remote-work specs
              </h3>
              <p className="mt-2 text-sm leading-6 text-espresso/70">
                Check actual Mbps speeds, wall socket availability, room noise,
                laptop policies, time limits, and a realistic 3-hour drink +
                snack budget before commuting.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-espresso/8 bg-stone-50/80 px-2.5 py-2">
                <Wifi className="size-3.5 text-caramel" />
                <p className="mt-1 font-mono text-[11px] font-bold text-espresso">
                  85 Mbps
                </p>
              </div>
              <div className="rounded-xl border border-espresso/8 bg-stone-50/80 px-2.5 py-2">
                <Volume2 className="size-3.5 text-caramel" />
                <p className="mt-1 text-[11px] font-bold text-espresso">
                  Quiet
                </p>
              </div>
              <div className="rounded-xl border border-espresso/8 bg-stone-50/80 px-2.5 py-2">
                <Banknote className="size-3.5 text-caramel" />
                <p className="mt-1 font-mono text-[11px] font-bold text-espresso">
                  ~₱210
                </p>
              </div>
            </div>
          </article>

          {/* Pillar 4: Cloud Shortlist + Moderated Community */}
          <article className="flex flex-col justify-between rounded-2xl border border-espresso/10 bg-white p-6 shadow-xs md:col-span-7">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid size-10 place-items-center rounded-xl bg-amber-100/80 text-caramel">
                  <Bookmark className="size-5" />
                </span>
                <span className="grid size-10 place-items-center rounded-xl bg-stone-100 text-espresso/75">
                  <ShieldCheck className="size-5" />
                </span>
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-espresso sm:text-2xl">
                Curated depth meets live OpenStreetMap coverage
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-espresso/70">
                Work-rated listings sit alongside live OpenStreetMap coffee
                shops so you&apos;re never staring at an empty map. Sign in with
                Google anytime to bookmark spots across devices or submit missing
                cafe details for moderator review.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-espresso/8 bg-stone-50/80 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-3 text-xs text-espresso/75">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <span className="size-2.5 rounded-full bg-espresso" />
                  Work-rated listing
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <span className="size-2.5 rounded-full border border-stone-500 bg-cream" />
                  OpenStreetMap spot
                </span>
              </div>
              <Link
                href="/suggest"
                className="inline-flex items-center gap-1 text-xs font-semibold text-caramel-ink hover:text-espresso"
              >
                Suggest a spot
                <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
          </article>
        </div>
      </section>

      {/* 3. Philippine Coffee Corridors (STARTER_AREAS) */}
      <section className="relative overflow-hidden border-y border-espresso/10 bg-[#f4efe6]/70">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
                Popular coffee corridors
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-bold leading-tight tracking-tight text-espresso sm:text-4xl">
                Explore by neighborhood hub
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-6 text-espresso/70">
                Launch the live map centered on major Philippine study and
                work districts — or drag anywhere nationwide.
              </p>
            </div>

            <Link
              href="/cafes"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 self-start rounded-xl border border-espresso/15 bg-white px-4 text-xs font-semibold text-espresso shadow-2xs transition hover:border-espresso/30 sm:self-auto"
            >
              <MapPin className="size-3.5 text-caramel" />
              View All Cafés directory
            </Link>
          </div>

          <div className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {STARTER_AREAS.map((area) => (
              <Link
                key={area.name}
                href={`/explore?preset=${encodeURIComponent(area.name)}`}
                className="group flex flex-col justify-between rounded-2xl border border-espresso/10 bg-white/95 p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-caramel/45 hover:bg-white hover:shadow-md hover:shadow-espresso/5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100/75 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-caramel-ink">
                      <MapPin className="size-3 text-caramel" />
                      5 km radius
                    </span>
                    <span className="font-mono text-[11px] text-espresso/45">
                      {area.lat.toFixed(2)}°N, {area.lng.toFixed(2)}°E
                    </span>
                  </div>

                  <h3 className="mt-3.5 font-display text-xl font-bold text-espresso transition group-hover:text-caramel">
                    {area.name}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-espresso/65">
                    {area.tagline}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-espresso/8 pt-3 text-xs font-semibold text-espresso/75 group-hover:text-espresso">
                  <span>Explore live pins &amp; hours</span>
                  <ArrowUpRight className="size-4 text-espresso/35 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-caramel" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Featured Work-Rated Cafes (Live Curated CafeCard Showcase) */}
      {featuredCafes.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
                Top work-score picks
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-bold leading-tight tracking-tight text-espresso sm:text-4xl">
                Spots rated for deep work &amp; study
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-6 text-espresso/70">
                Every curated listing breaks down Wi-Fi speed, power outlets,
                ambient noise, and estimated 3-hour spend.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/explore?openNow=1"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-espresso/15 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/30"
              >
                <Clock className="size-3.5 text-caramel" />
                See open now
              </Link>
              <Link
                href="/explore"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
              >
                <Compass className="size-3.5 text-amber-300" />
                View all on map
              </Link>
            </div>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
            <p className="mt-4 flex items-center gap-1.5 text-xs text-espresso/55">
              <Info className="size-3.5 shrink-0 text-caramel" />
              Sample curated listings shown during beta — verify live hours and
              prices before visiting.
            </p>
          )}
        </section>
      )}

      {/* 5. How KapeWhere Works (3 Editorial Photo Cards) */}
      <section className="mx-auto max-w-6xl border-t border-espresso/10 px-4 py-12 sm:py-16">
        <div className="max-w-2xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
            How it works
          </p>
          <h2 className="mt-1.5 font-display text-3xl font-bold leading-tight tracking-tight text-espresso sm:text-4xl">
            From craving coffee to sitting down in three steps.
          </h2>
        </div>

        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {STEPS.map((item) => (
            <div
              key={item.step}
              className="overflow-hidden rounded-2xl border border-espresso/10 bg-white shadow-xs"
            >
              <div className="relative h-40 overflow-hidden bg-latte">
                <Image
                  src={item.image}
                  alt={item.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 380px"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-espresso/50 via-transparent to-transparent" />
                <span className="absolute left-3.5 top-3.5 rounded-full bg-espresso/90 px-2.5 py-1 font-mono text-xs font-bold text-cream backdrop-blur">
                  Step {item.step}
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-display text-lg font-bold text-espresso">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-espresso/70">
                  {item.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Roasted-Espresso Closing Callout Banner */}
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-2 sm:pb-20">
        <div className="relative overflow-hidden rounded-3xl border border-espresso/15 bg-espresso px-6 py-9 text-cream shadow-xl shadow-espresso/10 sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 size-72 rounded-full bg-caramel/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 left-12 size-64 rounded-full bg-amber-300/10 blur-3xl"
          />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-cream/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-cream/90">
                <BrandLogo variant="glyph" alt="" className="h-4 w-auto" />
                Community-verified across the Philippines
              </div>
              <h2 className="mt-3.5 font-display text-3xl font-bold leading-tight tracking-tight text-cream sm:text-4xl">
                Ready to find your next go-to table?
              </h2>
              <p className="mt-2.5 text-sm leading-6 text-cream/75 sm:text-base">
                Open the live map right away as a guest — or sign in with Google
                to sync your saved cafe shortlist and help keep local opening
                hours accurate.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/explore"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-cream px-5 text-sm font-semibold text-espresso shadow-sm transition hover:bg-white"
              >
                <Compass className="size-4 text-caramel" />
                Launch live map
              </Link>
              <Link
                href="/suggest"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-cream/20 bg-white/10 px-5 text-sm font-semibold text-cream transition hover:border-cream/35 hover:bg-white/15"
              >
                <Plus className="size-4 text-amber-300" />
                Suggest a cafe
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
