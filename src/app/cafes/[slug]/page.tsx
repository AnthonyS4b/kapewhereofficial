import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Banknote, Plug, Volume2, Wifi } from "lucide-react";
import { CafeAboutSection } from "@/components/cafe-about-section";
import { CafeHoursCard } from "@/components/cafe-hours-card";
import { CafeShareCopyActions } from "@/components/cafe-share-copy-actions";
import { CafeViewTracker } from "@/components/cafe-view-tracker";
import {
  AppleMapsButton,
  DirectionsButton,
} from "@/components/directions-button";
import DirectionsPanel from "@/components/directions-panel";
import { PopularTimesCard } from "@/components/popular-times-card";
import { CafePhotoGallery } from "@/components/cafe-photo-gallery";
import { SaveCafeButton } from "@/components/save-cafe-button";
import { SimilarCafes } from "@/components/similar-cafes";
import { VerifiedBadge } from "@/components/verified-badge";
import { WorkScorePanel } from "@/components/work-score";
import { buildCuratedAbout } from "@/lib/cafe-about";
import { getCafeSchedule } from "@/lib/nearby";
import { toSavedFromCurated } from "@/lib/saved-cafes";
import { rankSimilarCafes, type SimilarCafeItem } from "@/lib/similar-cafes";
import {
  distanceKm,
  estimateStay,
  getWorkScore,
  hoursLabel,
  isOpenNow,
  laptopLabel,
  noiseLabel,
  outletLabel,
  priceBandLabel,
} from "@/lib/cafes";
import { getCafeBySlug, getPublishedCafes } from "@/lib/queries";

// Cafe data is read per request; opt this segment out of instant-navigation
// validation so the page can block while Supabase responds.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cafe = await getCafeBySlug(slug);

  if (!cafe) return { title: "Cafe not found" };

  const wifi = cafe.wifiMbps ? `${cafe.wifiMbps} Mbps wifi` : "no wifi";

  return {
    title: `${cafe.name} in ${cafe.neighborhood}`,
    description: `${cafe.name} in ${cafe.neighborhood}, ${cafe.city}: ${wifi}, ${outletLabel(
      cafe.outletCoverage,
    ).toLowerCase()} with outlets, ${noiseLabel(cafe.noiseLevel).toLowerCase()} noise.`,
  };
}

export default async function CafePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cafe = await getCafeBySlug(slug);

  if (!cafe) notFound();

  const { score, breakdown } = getWorkScore(cafe);
  const budget = estimateStay(cafe);
  const suggestUrl = `/suggest?edit=${encodeURIComponent(cafe.slug)}`;

  const now = new Date();
  const schedule = getCafeSchedule(cafe, now);
  const about = buildCuratedAbout(cafe);

  const similarCafes: SimilarCafeItem[] = rankSimilarCafes(
    {
      city: cafe.city,
      tags: cafe.tags,
      priceBand: cafe.priceBand,
      aircon: cafe.aircon,
      wifi: cafe.wifiMbps !== null,
    },
    (await getPublishedCafes())
      .filter((other) => other.id !== cafe.id)
      .map((other) => ({
        id: other.id,
        kind: "curated" as const,
        slug: other.slug,
        name: other.name,
        area: other.neighborhood || other.city,
        city: other.city,
        distanceKm:
          Number.isFinite(cafe.lat) &&
          Number.isFinite(cafe.lng) &&
          Number.isFinite(other.lat) &&
          Number.isFinite(other.lng)
            ? distanceKm(cafe, other)
            : null,
        hoursSummary: hoursLabel(other),
        openNow: isOpenNow(other, now),
        tags: other.tags,
        priceBand: other.priceBand,
        aircon: other.aircon,
        wifi: other.wifiMbps !== null,
      })),
    3,
  );

  const heroWorkSpecs = [
    {
      label: "Wi-Fi",
      value: cafe.wifiMbps ? `${cafe.wifiMbps} Mbps` : "No Wi-Fi",
      icon: Wifi,
    },
    {
      label: "Outlets",
      value: outletLabel(cafe.outletCoverage),
      icon: Plug,
    },
    {
      label: "Room noise",
      value: noiseLabel(cafe.noiseLevel),
      icon: Volume2,
    },
    {
      label: "3-hr stay",
      value: `~₱${budget} · ${cafe.timeLimitMins ? `${cafe.timeLimitMins}m cap` : "No limit"}`,
      icon: Banknote,
    },
  ] as const;

  const essentials = [
    {
      label: "Wifi",
      value: cafe.wifiMbps ? `${cafe.wifiMbps} Mbps` : "No wifi",
    },
    {
      label: "Outlets",
      value: outletLabel(cafe.outletCoverage),
    },
    {
      label: "Noise",
      value: noiseLabel(cafe.noiseLevel),
    },
    {
      label: "Aircon",
      value: cafe.aircon ? "Yes" : "No / al fresco",
    },
    {
      label: "Laptop policy",
      value: laptopLabel(cafe.laptopPolicy),
    },
    {
      label: "Time limit",
      value: cafe.timeLimitMins ? `${cafe.timeLimitMins} min` : "No limit",
    },
    {
      label: "Min spend",
      value: cafe.minSpend ? `₱${cafe.minSpend}` : "None",
    },
    {
      label: "Seats",
      value: `${cafe.seats} seats`,
    },
  ];

  const scoreRows = [
    {
      label: "Wifi",
      value: breakdown.wifi,
      max: 25,
      note: cafe.wifiMbps ? `${cafe.wifiMbps} Mbps` : "No wifi",
    },
    {
      label: "Outlets",
      value: breakdown.outlets,
      max: 25,
      note: outletLabel(cafe.outletCoverage),
    },
    {
      label: "Noise",
      value: breakdown.noise,
      max: 20,
      note: noiseLabel(cafe.noiseLevel),
    },
    {
      label: "Laptop policy",
      value: breakdown.policy,
      max: 15,
      note: laptopLabel(cafe.laptopPolicy),
    },
    {
      label: "Time limit",
      value: breakdown.time,
      max: 10,
      note: cafe.timeLimitMins ? `${cafe.timeLimitMins} min` : "No limit",
    },
    {
      label: "Value",
      value: breakdown.value,
      max: 5,
      note: cafe.minSpend ? `₱${cafe.minSpend} min spend` : "No min spend",
    },
  ];

  return (
    <div className="pb-16">
      <CafeViewTracker
        cafeId={cafe.id}
        cafeName={cafe.name}
        city={cafe.city}
        lat={cafe.lat}
        lng={cafe.lng}
      />
      <CafePhotoGallery
        key={cafe.id}
        cafeName={cafe.name}
        suggestHref={suggestUrl}
        variant="banner"
        fallbackGradient={`linear-gradient(135deg, ${cafe.toneFrom}, ${cafe.toneTo})`}
        spotKey={cafe.id}
        initialPhoto={
          cafe.coverPhotoUrl
            ? {
                id: `cover:${cafe.id}`,
                url: cafe.coverPhotoUrl,
                caption: cafe.coverPhotoAlt || `${cafe.name} cafe photo`,
                attribution: "KapeWhere verified photo",
                sourceUrl: null,
                sourceType: "community",
              }
            : null
        }
      />

      <div className="mx-auto max-w-5xl px-4">
        <div className="relative -mt-20">
          <Link
            href="/cafes"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-espresso/70 shadow-sm ring-1 ring-espresso/10 backdrop-blur transition hover:text-espresso dark:bg-[#1c1612]/90 dark:text-[#f5efe6]/85 dark:ring-white/15 dark:hover:text-[#f5efe6]"
          >
            <ArrowLeft className="size-3.5" />
            All Cafés
          </Link>

          <div className="mt-3 rounded-xl border border-espresso/15 bg-white p-5 shadow-[0_10px_24px_-12px_rgba(35,26,18,0.12)] dark:border-white/14 dark:bg-[#1c1612] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:p-7">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-espresso/[0.06] px-2.5 py-1 text-xs font-semibold text-espresso/75 dark:bg-white/10 dark:text-[#f5efe6]/85">
                    {cafe.neighborhood}
                  </span>
                  <span className="rounded-md bg-espresso/[0.06] px-2.5 py-1 text-xs font-semibold text-espresso/75 dark:bg-white/10 dark:text-[#f5efe6]/85">
                    {priceBandLabel(cafe.priceBand)}
                  </span>
                  {cafe.studentDiscount && (
                    <span className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Student discount
                    </span>
                  )}
                </div>

                <h1 className="mt-3 break-words font-display text-3xl font-semibold leading-tight tracking-tight text-espresso dark:text-[#f5efe6] sm:text-5xl">
                  {cafe.name}
                </h1>

                <p className="mt-2 text-sm text-espresso/65 dark:text-[#b8a998]">
                  {cafe.address}, {cafe.city}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <VerifiedBadge
                    verifiedAt={cafe.verifiedAt}
                    confirmations={cafe.confirmations}
                  />
                  <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-espresso/70 dark:bg-[#251d17] dark:text-[#b8a998]">
                    {hoursLabel(cafe)}
                  </span>
                </div>
              </div>

              <div className="w-full shrink-0 sm:w-44">
                <WorkScorePanel score={score} />
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {heroWorkSpecs.map((spec) => {
                const Icon = spec.icon;
                return (
                  <div
                    key={spec.label}
                    className="rounded-none border-0 bg-transparent px-0 py-0 sm:rounded-xl sm:border sm:border-espresso/10 sm:bg-stone-50/80 sm:px-3 sm:py-2.5 sm:dark:border-white/10 sm:dark:bg-[#251d17]"
                  >
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-espresso/65 dark:text-[#b8a998]">
                      <Icon className="size-3 text-caramel dark:text-amber-400" aria-hidden="true" />
                      {spec.label}
                    </dt>
                    <dd className="mt-1 text-xs font-semibold text-espresso dark:text-[#f5efe6] sm:text-sm">
                      {spec.value}
                    </dd>
                  </div>
                );
              })}
            </dl>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <DirectionsButton
                cafeName={cafe.name}
                lat={cafe.lat}
                lng={cafe.lng}
              />
              <AppleMapsButton
                cafeName={cafe.name}
                lat={cafe.lat}
                lng={cafe.lng}
              />
              <SaveCafeButton cafe={toSavedFromCurated(cafe)} variant="button" />
              <CafeShareCopyActions
                cafeName={cafe.name}
                fullAddress={`${cafe.address}, ${cafe.city}`}
                sharePath={`/cafes/${cafe.slug}`}
                size="md"
              />
              <Link
                href={suggestUrl}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-stone-100/80 px-5 text-sm font-semibold text-espresso/80 transition hover:bg-stone-200/70 hover:text-espresso active:scale-[0.98] dark:bg-[#251d17] dark:text-[#f5efe6] sm:w-auto"
              >
                Suggest an edit
              </Link>
            </div>
          </div>
        </div>

        <CafeAboutSection
          about={about}
          suggestHref={suggestUrl}
          className="mt-6"
        />

        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0 space-y-6">
            <section className="rounded-none border-0 bg-transparent p-0 sm:rounded-xl sm:border sm:border-espresso/14 sm:bg-white sm:p-6 sm:dark:border-white/14 sm:dark:bg-[#1c1612]">
              <h2 className="font-display text-xl font-semibold text-espresso dark:text-[#f5efe6]">
                Work essentials
              </h2>
              <p className="mt-1 text-xs text-espresso/65 dark:text-[#b8a998]">
                What actually matters when you plan to stay a while.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {essentials.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl bg-stone-50 p-3 dark:bg-[#251d17]"
                  >
                    <p className="text-xs font-medium text-espresso/60 dark:text-[#b8a998]">
                      {item.label}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-espresso/85 dark:text-[#f5efe6]">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-none border-0 bg-transparent p-0 sm:rounded-xl sm:border sm:border-espresso/14 sm:bg-white sm:p-6 sm:dark:border-white/14 sm:dark:bg-[#1c1612]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-espresso dark:text-[#f5efe6]">
                    Why this score?
                  </h2>
                  <p className="mt-1 text-xs text-espresso/65 dark:text-[#b8a998]">
                    The work score is a transparent 0–5 summary. Judge the
                    breakdown yourself.
                  </p>
                </div>
                <span className="rounded-full bg-espresso px-2.5 py-1 text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                  {score.toFixed(1)}/5
                </span>
              </div>

              <div className="mt-5 space-y-3.5">
                {scoreRows.map((row) => (
                  <div key={row.label}>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-semibold text-espresso/70 dark:text-[#f5efe6]/85">
                        {row.label}
                      </span>
                      <span className="text-espresso/65 dark:text-[#b8a998]">{row.note}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-[#251d17]">
                      <div
                        className="h-full rounded-full bg-caramel dark:bg-amber-400"
                        style={{ width: `${(row.value / row.max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-none border-0 bg-transparent p-0 sm:rounded-xl sm:border sm:border-espresso/14 sm:bg-white sm:p-6 sm:dark:border-white/14 sm:dark:bg-[#1c1612]">
              <h2 className="font-display text-xl font-semibold text-espresso dark:text-[#f5efe6]">
                What people order
              </h2>
              <ul className="mt-3 divide-y divide-espresso/10 dark:divide-white/10">
                {cafe.menuHighlights.map((item) => (
                  <li
                    key={item.name}
                    className="flex items-center justify-between gap-4 py-2.5 text-sm"
                  >
                    <span className="text-espresso/75 dark:text-[#b8a998]">{item.name}</span>
                    <span className="font-semibold text-espresso dark:text-[#f5efe6]">₱{item.price}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-espresso/65 dark:text-[#b8a998]">
                {cafe.isSample
                  ? "Sample menu highlights. Prices may change; confirm in-store."
                  : "Prices may change; confirm in-store."}
              </p>
            </section>

            <section
              id="directions"
              className="scroll-mt-24 rounded-none border-0 bg-transparent p-0 sm:rounded-xl sm:border sm:border-espresso/14 sm:bg-white sm:p-6 sm:dark:border-white/14 sm:dark:bg-[#1c1612]"
            >
              <h2 className="font-display text-xl font-semibold text-espresso dark:text-[#f5efe6]">
                Arrival &amp; commute
              </h2>
              <p className="mt-1 text-xs text-espresso/65 dark:text-[#b8a998]">
                Local landmarks, proximity estimate, and Google Maps navigation.
              </p>
              <DirectionsPanel
                cafe={{
                  name: cafe.name,
                  lat: cafe.lat,
                  lng: cafe.lng,
                  commuteNote: cafe.commuteNote,
                }}
              />
            </section>

            <PopularTimesCard
              schedule={schedule}
              seed={cafe.id}
              now={now}
            />
          </div>

          <aside className="min-w-0 space-y-4">
            <CafeHoursCard cafe={cafe} />

            <div className="rounded-none border-0 bg-transparent p-0 sm:rounded-xl sm:border sm:border-espresso/14 sm:bg-white sm:p-5 sm:dark:border-white/14 sm:dark:bg-[#1c1612]">
              <h2 className="font-display text-lg font-semibold text-espresso dark:text-[#f5efe6]">Plan your stay</h2>
              <dl className="mt-3 divide-y divide-espresso/10 text-sm dark:divide-white/10">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-espresso/65 dark:text-[#b8a998]">Cheapest drink</dt>
                  <dd className="font-semibold text-espresso dark:text-[#f5efe6]">₱{cafe.cheapestDrink}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-espresso/65 dark:text-[#b8a998]">3-hour estimate</dt>
                  <dd className="font-semibold text-espresso dark:text-[#f5efe6]">~₱{budget}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-espresso/65 dark:text-[#b8a998]">Seats</dt>
                  <dd className="font-semibold text-espresso dark:text-[#f5efe6]">{cafe.seats}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-espresso/65 dark:text-[#b8a998]">GCash</dt>
                  <dd className="font-semibold text-espresso dark:text-[#f5efe6]">
                    {cafe.gcash ? "Accepted" : "Cash only"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border-0 bg-[#f4efe6] p-5 dark:bg-[#191410] sm:border sm:border-espresso/14 sm:dark:border-white/14">
              <h2 className="text-sm font-semibold text-espresso dark:text-[#f5efe6]">How we verify</h2>
              <p className="mt-2 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                Every cafe is checked in person or confirmed by at least three
                visitors. The date on each listing is the last confirmed check,
                not a one-time import.
              </p>
              <p className="mt-2 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                See something wrong?{" "}
                <Link
                  href={suggestUrl}
                  className="font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2 dark:text-amber-400"
                >
                  Suggest an edit
                </Link>
                .
              </p>
            </div>

            {cafe.isSample && (
              <div className="rounded-none border-0 bg-transparent p-0 sm:rounded-2xl sm:border sm:border-espresso/10 sm:bg-white sm:p-4 sm:dark:border-white/12 sm:dark:bg-[#1c1612]">
                <p className="text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                  This is sample data for the walking skeleton. Hours, prices,
                  and amenities are placeholders until field verification.
                </p>
              </div>
            )}
          </aside>
        </div>

        <div className="mt-8">
          <SimilarCafes
            items={similarCafes}
            headingId="cafe-similar-heading"
          />
        </div>
      </div>
    </div>
  );
}
