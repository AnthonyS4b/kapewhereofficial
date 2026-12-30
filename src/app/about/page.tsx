import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Compass, HelpCircle, MapPin, Plus } from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import DitherBackground from "@/components/dither-background";

export const metadata: Metadata = {
  title: "About",
  description:
    "How KapeWhere helps you find open cafes, commute tips, and work-friendly coffee spots across the Philippines.",
};

const WORK_SCORE_WEIGHTS = [
  {
    factor: "Wi-Fi speed",
    points: "25 pts",
    note: "100+ Mbps scores full points; scaled down for slower or unverified connections.",
  },
  {
    factor: "Power outlets",
    points: "25 pts",
    note: "Full points when outlets reach most tables; partial points for limited sockets.",
  },
  {
    factor: "Ambient noise",
    points: "20 pts",
    note: "Quiet rooms score highest, moderate spaces next, lively rooms lowest.",
  },
  {
    factor: "Laptop policy",
    points: "15 pts",
    note: "Rewards spots that explicitly welcome laptops without restrictive table rules.",
  },
  {
    factor: "Stay time limit",
    points: "10 pts",
    note: "No time cap or 24-hour seating earns full marks; shorter limits score less.",
  },
  {
    factor: "Minimum spend value",
    points: "5 pts",
    note: "No minimum spend or budget-friendly thresholds score higher for 3-hour stays.",
  },
] as const;

const PLATFORM_PRINCIPLES = [
  {
    title: "Live Manila opening hours",
    detail:
      "Curated schedules and live opening-hours tags are evaluated against Asia/Manila time so late-night closes and closed weekdays stay accurate.",
  },
  {
    title: "Curated depth plus nationwide coverage",
    detail:
      "Work-rated listings sit beside live coffee shop pins across the Philippines. Any nearby spot can be upgraded with real Wi-Fi and outlet specs.",
  },
  {
    title: "Proximity estimates plus Google Maps handoff",
    detail:
      "See how far a cafe is from your location with last-mile commute notes, then launch turn-by-turn navigation in Google Maps when you're ready to go.",
  },
  {
    title: "Free to browse, moderated to edit",
    detail:
      "No account is required to search, filter, or get directions. Sign in with Google when you want to sync saved cafes across devices or submit a listing update for review.",
  },
] as const;

const DEVELOPERS = [
  {
    name: "John Anthony Sabater",
    role: "Co-creator · Developer",
    avatar: "/images/developers/john-anthony-sabater.jpg",
  },
  {
    name: "Benz Rusty Nanos",
    role: "Co-creator · Developer",
    avatar: "/images/developers/benz-rusty-nanos.jpg",
  },
] as const;

export default function AboutPage() {
  return (
    <>
      {/* 1. Editorial Header + Coffee Bar Context */}
      <section className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/80 dark:border-white/12 dark:bg-[#191410]/85">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto max-w-6xl px-4 py-10 sm:py-14">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-12">
            <div className="min-w-0">
              <BrandLogo variant="mark" alt="" className="h-8 w-auto" />
              <h1 className="mt-4 font-display text-4xl font-bold leading-[1.05] tracking-[-0.025em] text-espresso dark:text-[#f5efe6] sm:text-5xl">
                Built so a coffee trip isn&apos;t a guessing game.
              </h1>
              <p className="mt-3.5 max-w-[56ch] text-base leading-7 text-espresso/75 dark:text-[#b8a998]">
                KapeWhere is a student-built Philippine cafe finder focused on
                the practical details general map apps leave out: whether a
                shop is actually open right now, how far the walk is, and
                whether you can plug in for a few hours.
              </p>
            </div>

            <figure>
              <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-espresso/15 bg-latte dark:border-white/14 dark:bg-[#251d17]">
                <Image
                  src="/images/cafes/espresso-bar.jpg"
                  alt="Independent coffee shop espresso counter with pour-over equipment and warm lighting"
                  fill
                  sizes="(max-width: 1024px) 100vw, 520px"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-2 text-xs text-espresso/60 dark:text-[#b8a998]">
                Built for Philippine students, remote workers, and anyone
                looking for a dependable neighborhood seat.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* 2. Work Score Rubric + How KapeWhere Works */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-3xl">
              How the 5-point Work Score is calculated
            </h2>
            <p className="mt-2 max-w-[54ch] text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
              Curated listings are scored out of 100 points across six study and
              remote-work factors, then divided by 20 so you can compare spots
              at a glance.
            </p>

            <dl className="mt-6 divide-y divide-espresso/12 border-y border-espresso/15 bg-white/70 dark:divide-white/12 dark:border-white/15 dark:bg-[#1c1612]">
              {WORK_SCORE_WEIGHTS.map((item) => (
                <div
                  key={item.factor}
                  className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 px-4 py-3.5"
                >
                  <dt className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6] sm:text-base">
                    {item.factor}
                  </dt>
                  <dd className="font-mono text-xs font-semibold text-caramel-ink dark:text-amber-400">
                    {item.points}
                  </dd>
                  <dd className="col-span-2 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                    {item.note}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-3xl">
              What KapeWhere checks for you
            </h2>
            <p className="mt-2 max-w-[54ch] text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
              Every page shares the same live schedule checks, work score
              rubric, and local saved shortlist.
            </p>

            <dl className="mt-6 divide-y divide-espresso/12 border-y border-espresso/15 dark:divide-white/12 dark:border-white/15">
              {PLATFORM_PRINCIPLES.map((item) => (
                <div key={item.title} className="py-4">
                  <dt className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                    {item.title}
                  </dt>
                  <dd className="mt-1 text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
                    {item.detail}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* 3. Developer Recognition */}
      <section className="border-t border-espresso/15 bg-[#f6f1e8]/65 dark:border-white/12 dark:bg-[#191410]/70">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start lg:gap-14">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-caramel-ink dark:text-amber-400">
                Built by
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-3xl">
                The developers behind KapeWhere
              </h2>
              <p className="mt-3 max-w-[56ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998]">
                We&apos;re graduating student developers from the Philippines
                who spent too many study and coding sessions hauling laptops to
                coffee shops—only to run into weak Wi-Fi, zero wall outlets,
                unexpectedly closed doors, or tables too loud to focus.
              </p>
              <p className="mt-3 max-w-[56ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998]">
                We built KapeWhere to replace that guesswork with one honest,
                community-powered Philippine cafe guide: live Asia/Manila hours,
                room vibe, outlet reach, Wi-Fi notes, and realistic three-hour
                stay budgets so students, remote workers, and casual coffee
                lovers know what to expect before heading out.
              </p>
            </div>

            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-espresso/60 dark:text-[#b8a998]">
                Creators · Philippines
              </p>
              <ul className="mt-3 divide-y divide-espresso/12 border-y border-espresso/15 dark:divide-white/12 dark:border-white/15">
                {DEVELOPERS.map((dev) => (
                  <li
                    key={dev.name}
                    className="flex items-center gap-4 py-4"
                  >
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-full border border-espresso/15 bg-latte dark:border-white/14 dark:bg-[#251d17] sm:size-16">
                      <Image
                        src={dev.avatar}
                        alt={dev.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-lg font-bold leading-snug text-espresso dark:text-[#f5efe6]">
                        {dev.name}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-espresso/65 dark:text-[#b8a998]">
                        {dev.role}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Open Geography Credits + Closing Actions */}
      <section className="border-t border-espresso/15 bg-white/75 dark:border-white/12 dark:bg-[#1c1612]/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:py-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-display text-xl font-bold tracking-[-0.015em] text-espresso dark:text-[#f5efe6] sm:text-2xl">
              Powered by open community geography
            </h2>
            <p className="mt-2 text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
              Map tiles come from{" "}
              <a
                href="https://openfreemap.org"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-espresso underline decoration-espresso/25 underline-offset-2 hover:text-caramel-ink dark:text-[#f5efe6] dark:decoration-white/25 dark:hover:text-amber-400"
              >
                OpenFreeMap
              </a>{" "}
              and{" "}
              <a
                href="https://www.openmaptiles.org"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-espresso underline decoration-espresso/25 underline-offset-2 hover:text-caramel-ink dark:text-[#f5efe6] dark:decoration-white/25 dark:hover:text-amber-400"
              >
                OpenMapTiles
              </a>
              , neighborhood cafe pins from{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-espresso underline decoration-espresso/25 underline-offset-2 hover:text-caramel-ink dark:text-[#f5efe6] dark:decoration-white/25 dark:hover:text-amber-400"
              >
                OpenStreetMap
              </a>
              . Because public map data can miss new openings or holiday hours,
              community submissions keep listings current.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/explore"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
            >
              <Compass className="size-3.5 text-amber-300 dark:text-[#14100d]" />
              Open live map
            </Link>
            <Link
              href="/cafes"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-espresso/20 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/40 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
            >
              <MapPin className="size-3.5 text-caramel dark:text-amber-400" />
              Browse cafes
            </Link>
            <Link
              href="/suggest"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-espresso/20 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/40 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
            >
              <Plus className="size-3.5 text-caramel dark:text-amber-400" />
              Suggest a cafe
            </Link>
            <Link
              href="/faq"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-espresso/20 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/40 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
            >
              <HelpCircle className="size-3.5 text-caramel dark:text-amber-400" />
              Read FAQ
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
