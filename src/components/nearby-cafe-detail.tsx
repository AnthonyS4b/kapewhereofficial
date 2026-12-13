"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  Car,
  Clock,
  ExternalLink,
  Footprints,
  Motorbike,
  Plug,
  Plus,
  Volume2,
  Wifi,
} from "lucide-react";
import { BusinessHoursCard } from "@/components/business-hours-card";
import { CafeAboutSection } from "@/components/cafe-about-section";
import { CafeShareCopyActions } from "@/components/cafe-share-copy-actions";
import DirectionsPanel from "@/components/directions-panel";
import { AppleMapsIcon, GoogleMapsIcon } from "@/components/maps-brand-icons";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import { PopularTimesCard } from "@/components/popular-times-card";
import { SamplePhotoGallery } from "@/components/sample-photo-gallery";
import { SaveCafeButton } from "@/components/save-cafe-button";
import { SimilarCafes } from "@/components/similar-cafes";
import { buildNearbyAbout } from "@/lib/cafe-about";
import type { SimilarCafeItem } from "@/lib/similar-cafes";
import { trackAnalyticsEvent } from "@/lib/analytics-client";
import { distanceKm, formatDistance } from "@/lib/cafes";
import {
  buildExploreFocusUrl,
  buildSuggestUrlFromNearby,
  getOsmSchedule,
  type NearbyCafe,
} from "@/lib/nearby";
import {
  buildAppleMapsDirectionsUrl,
  buildGoogleMapsDirectionsUrl,
  estimateTravelMinutes,
  formatTravelDuration,
  recommendedTravelMode,
  travelModeVerb,
  type TravelMode,
} from "@/lib/routing";
import { toSavedFromNearby } from "@/lib/saved-cafes";

export interface OpenAlternativeCafe {
  id: string;
  kind: "curated" | "osm";
  slug?: string;
  name: string;
  address: string;
  distanceKm: number;
  hoursSummary?: string | null;
}

interface NearbyCafeDetailProps {
  cafe: NearbyCafe;
  userLocation: { lat: number; lng: number } | null;
  distanceOrigin?: { lat: number; lng: number } | null;
  totalCount: number;
  radiusKm: number | null;
  areaTitle?: string | null;
  openAlternatives?: readonly OpenAlternativeCafe[];
  similarCafes?: readonly SimilarCafeItem[];
  now?: Date | null;
  onClose: () => void;
  onSelectAlternative?: (id: string) => void;
}

function formatLinkLabel(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes("instagram.com")) return "Instagram";
  if (lower.includes("facebook.com") || lower.includes("fb.com")) {
    return "Facebook";
  }
  return "Website";
}

const EXTRA_LISTING_DETAILS = [
  "Commute tip",
  "Drink prices",
  "Laptop policy",
  "Seat count",
] as const;

export default function NearbyCafeDetail({
  cafe,
  userLocation,
  distanceOrigin = userLocation,
  totalCount,
  radiusKm,
  areaTitle = null,
  openAlternatives = [],
  similarCafes = [],
  now = null,
  onClose,
  onSelectAlternative,
}: NearbyCafeDetailProps) {
  useEffect(() => {
    trackAnalyticsEvent({
      eventType: "cafe_view",
      spotKey: cafe.id,
      cafeName: cafe.name,
      locationLabel: cafe.city || null,
      lat: cafe.lat,
      lng: cafe.lng,
    });
  }, [cafe.city, cafe.id, cafe.lat, cafe.lng, cafe.name]);

  const [selectedTravelMode, setSelectedTravelMode] =
    useState<TravelMode | null>(null);

  const rawDistanceKm = distanceOrigin ? distanceKm(distanceOrigin, cafe) : null;
  const distance = rawDistanceKm !== null ? formatDistance(rawDistanceKm) : null;
  const approxMode: TravelMode =
    selectedTravelMode ??
    (rawDistanceKm !== null ? recommendedTravelMode(rawDistanceKm) : "walking");
  const approxMinutes =
    rawDistanceKm !== null
      ? estimateTravelMinutes(rawDistanceKm, approxMode)
      : null;
  const googleMapsHref = buildGoogleMapsDirectionsUrl(
    cafe,
    userLocation,
    approxMode,
  );
  const appleMapsHref = buildAppleMapsDirectionsUrl(
    cafe,
    userLocation,
    approxMode,
  );
  const fullAddress =
    [cafe.address, cafe.city]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(", ") || cafe.name;
  const schedule = getOsmSchedule(cafe.openingHours, now);
  const about = buildNearbyAbout(cafe, schedule);
  const suggestHref = buildSuggestUrlFromNearby(cafe);
  const sharePath = buildExploreFocusUrl(cafe, areaTitle ?? undefined);
  const wifiLabel = cafe.wifiTag
    ? cafe.wifiTag.toLowerCase() === "yes"
      ? cafe.wifiFee
        ? `Available (${cafe.wifiFee})`
        : "Available · speed unverified"
      : cafe.wifiFee
        ? `${cafe.wifiTag} (${cafe.wifiFee})`
        : cafe.wifiTag
    : null;

  const workSpecTiles = [
    {
      label: "Wi-Fi",
      value: wifiLabel ?? "Not verified yet",
      known: wifiLabel !== null,
      icon: Wifi,
    },
    {
      label: "Outlets",
      value: "Not verified yet",
      known: false,
      icon: Plug,
    },
    {
      label: "Room noise",
      value: "Not verified yet",
      known: false,
      icon: Volume2,
    },
    {
      label: "3-hr stay & budget",
      value: "Not verified yet",
      known: false,
      icon: Banknote,
    },
  ] as const;

  const venueFacts = [
    cafe.aircon !== null
      ? {
          label: "Aircon",
          value: cafe.aircon ? "Air-conditioned" : "No aircon / open-air",
        }
      : null,
    cafe.outdoorSeating !== null
      ? {
          label: "Seating",
          value: cafe.outdoorSeating ? "Outdoor seating available" : "Indoor only",
        }
      : null,
  ].filter(
    (item): item is { label: string; value: string } => item !== null,
  );

  const areaBadgeLabel =
    areaTitle && radiusKm !== null
      ? `${areaTitle} · ${radiusKm} km`
      : radiusKm !== null
        ? `${radiusKm} km radius`
        : areaTitle || "All nearby";

  const allSpecsUnknown = workSpecTiles.every((spec) => !spec.known);

  const showOpenAlternatives =
    schedule.status.state === "closed" && openAlternatives.length > 0;

  return (
    <section
      id="nearby-cafe-detail"
      aria-labelledby="selected-nearby-heading"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-5 sm:py-7"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso/85 transition hover:border-espresso/35 hover:text-espresso dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30 touch-manipulation sm:h-9"
        >
          <ArrowLeft className="size-4 sm:size-3.5" />
          Back to {totalCount} {totalCount === 1 ? "cafe" : "cafes"}
        </button>

        <span
          title={areaBadgeLabel}
          className="min-w-0 truncate rounded-md border border-espresso/12 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-espresso/70 dark:border-white/14 dark:bg-[#1c1612] dark:text-[#b8a998]"
        >
          {areaBadgeLabel}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="min-w-0 space-y-5">
          <div className="rounded-xl border border-espresso/14 bg-white p-4 dark:border-white/14 dark:bg-[#1c1612] sm:p-6">
            {/* Status + save: one compact row so the name leads the hierarchy. */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <OsmStatusBadge status={schedule.status} />
              </div>
              <div className="shrink-0">
                <SaveCafeButton cafe={toSavedFromNearby(cafe)} variant="pill" />
              </div>
            </div>

            <h1
              id="selected-nearby-heading"
              className="mt-3 break-words font-display text-[1.75rem] font-bold leading-[1.08] tracking-tight text-espresso dark:text-[#f5efe6] sm:mt-4 sm:text-4xl"
            >
              {cafe.name}
            </h1>

            <p className="mt-1.5 text-sm leading-snug text-espresso/70 dark:text-[#b8a998] sm:mt-2">
              {fullAddress}
            </p>

            {schedule.days !== null && (
              <p className="mt-2 flex items-start gap-1.5 text-xs leading-snug text-espresso/70 dark:text-[#b8a998]">
                <Clock
                  className="mt-px size-3.5 shrink-0 text-caramel dark:text-amber-400"
                  aria-hidden="true"
                />
                <span>{schedule.todaySummary}</span>
              </p>
            )}

            {distance && (
              <div className="mt-4 sm:flex sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    title={
                      userLocation
                        ? "Estimated travel from your location"
                        : "Estimated travel from selected area center"
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-200"
                  >
                    {approxMode === "walking" ? (
                      <Footprints
                        className="size-3 shrink-0 text-caramel dark:text-amber-400"
                        aria-hidden="true"
                      />
                    ) : approxMode === "two_wheeler" ? (
                      <Motorbike
                        className="size-3 shrink-0 text-caramel dark:text-amber-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Car
                        className="size-3 shrink-0 text-caramel dark:text-amber-400"
                        aria-hidden="true"
                      />
                    )}
                    <span>{distance}</span>
                    {approxMinutes !== null && (
                      <>
                        <span
                          aria-hidden="true"
                          className="text-amber-900/35 dark:text-amber-300/40"
                        >
                          ·
                        </span>
                        <span className="font-medium text-amber-900/85 dark:text-amber-200/90">
                          ~{formatTravelDuration(approxMinutes)}{" "}
                          {travelModeVerb(approxMode)}
                        </span>
                      </>
                    )}
                  </span>
                  <span className="text-[11px] font-medium text-espresso/50 dark:text-[#b8a998]/80">
                    {userLocation ? "from your location" : "from area center"}
                  </span>
                </div>

                <div
                  role="group"
                  aria-label="Travel mode"
                  className="mt-2 grid grid-cols-3 gap-1 rounded-full border border-espresso/12 bg-stone-50 p-0.5 dark:border-white/14 dark:bg-[#251d17] sm:mt-0 sm:inline-grid sm:w-auto sm:gap-0.5 sm:p-1"
                >
                  {(
                    [
                      { key: "walking", label: "Walk", Icon: Footprints },
                      {
                        key: "two_wheeler",
                        label: "2-wheeler",
                        Icon: Motorbike,
                      },
                      { key: "driving", label: "Drive", Icon: Car },
                    ] as const
                  ).map(({ key, label, Icon }) => {
                    const active = approxMode === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedTravelMode(key)}
                        className={`inline-flex h-10 items-center justify-center gap-1 whitespace-nowrap rounded-full text-[11px] font-semibold transition touch-manipulation sm:h-7 sm:gap-1 sm:px-3 ${
                          active
                            ? "bg-espresso text-cream shadow-xs dark:bg-amber-400 dark:text-[#14100d]"
                            : "text-espresso/65 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                        }`}
                      >
                        <Icon className="size-3 shrink-0" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick utility actions: a 2×2 action grid keeps them thumb-sized. */}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <a
                href={googleMapsHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Directions in Google Maps"
                onClick={() => {
                  trackAnalyticsEvent({
                    eventType: "directions_request",
                    cafeName: cafe.name,
                    lat: cafe.lat,
                    lng: cafe.lng,
                  });
                }}
                className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-espresso px-3 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 sm:h-10 sm:w-auto sm:gap-2 sm:px-4"
              >
                <GoogleMapsIcon className="h-3.5 w-auto shrink-0" />
                <span className="sm:hidden">Google Maps</span>
                <span className="hidden sm:inline">Directions in Google Maps</span>
                <ExternalLink
                  className="hidden size-3 shrink-0 opacity-75 sm:block"
                  aria-hidden="true"
                />
              </a>

              <a
                href={appleMapsHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Directions in Apple Maps"
                onClick={() => {
                  trackAnalyticsEvent({
                    eventType: "directions_request",
                    cafeName: cafe.name,
                    lat: cafe.lat,
                    lng: cafe.lng,
                  });
                }}
                className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-espresso/18 bg-white px-3 text-xs font-semibold text-espresso transition hover:border-espresso/35 hover:bg-stone-50 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30 sm:h-10 sm:w-auto sm:gap-2 sm:px-4"
              >
                <AppleMapsIcon className="h-3.5 w-auto shrink-0" />
                <span>Apple Maps</span>
                <ExternalLink
                  className="hidden size-3.5 shrink-0 opacity-60 sm:block"
                  aria-hidden="true"
                />
              </a>

              <CafeShareCopyActions
                cafeName={cafe.name}
                fullAddress={fullAddress}
                sharePath={sharePath}
                size="md"
                className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-1 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
              />
            </div>

            {/* Above-the-fold Work & Stay Specs */}
            <div className="mt-5 border-t border-espresso/10 pt-4 dark:border-white/10">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-espresso/65 dark:text-[#b8a998]">
                  Work &amp; stay specs
                </p>
                <Link
                  href={suggestHref}
                  className="-mr-2 inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                >
                  <span className="hidden min-[360px]:inline">Been here? </span>
                  Verify specs
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>

              {allSpecsUnknown && (
                <p className="mt-1.5 text-xs leading-relaxed text-espresso/55 dark:text-[#b8a998]">
                  No one has field-checked this spot yet. Tap a spec to add what
                  you know.
                </p>
              )}

              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {workSpecTiles.map((spec) => {
                  const Icon = spec.icon;
                  if (spec.known) {
                    return (
                      <div
                        key={spec.label}
                        className="rounded-xl border border-espresso/12 bg-stone-50 p-3 dark:border-white/12 dark:bg-[#251d17]"
                      >
                        <p className="flex items-center gap-1.5 text-[11px] font-medium text-espresso/65 dark:text-[#b8a998]">
                          <Icon className="size-3 text-caramel dark:text-amber-400" aria-hidden="true" />
                          {spec.label}
                        </p>
                        <p className="mt-1 text-xs font-semibold capitalize text-espresso dark:text-[#f5efe6]">
                          {spec.value}
                        </p>
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={spec.label}
                      href={suggestHref}
                      aria-label={`Add ${spec.label.toLowerCase()} details`}
                      className="group flex flex-col justify-between rounded-xl border border-dashed border-espresso/20 bg-[#faf7f2]/80 p-3 transition hover:border-caramel/50 hover:bg-white dark:border-white/16 dark:bg-[#211a14] dark:hover:border-amber-400/50 dark:hover:bg-[#251d17]"
                    >
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-espresso/60 dark:text-[#b8a998]">
                        <Icon className="size-3 text-espresso/45 transition group-hover:text-caramel dark:text-[#b8a998]/70 dark:group-hover:text-amber-400" aria-hidden="true" />
                        {spec.label}
                      </p>
                      <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-espresso/60 transition group-hover:text-caramel-ink dark:text-[#b8a998] dark:group-hover:text-amber-400">
                        <Plus className="size-3" aria-hidden="true" />
                        Add details
                      </p>
                    </Link>
                  );
                })}
              </div>
            </div>

            {venueFacts.length > 0 && (
              <div className="mt-4 border-t border-espresso/10 pt-4 dark:border-white/10">
                <dl className="divide-y divide-espresso/8 text-sm dark:divide-white/8">
                  {venueFacts.map((fact) => (
                    <div
                      key={fact.label}
                      className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <dt className="text-xs font-medium text-espresso/60 dark:text-[#b8a998]">
                        {fact.label}
                      </dt>
                      <dd className="text-right text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                        {fact.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {(cafe.cuisine.length > 0 || cafe.phone || cafe.website) && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-espresso/10 pt-4 dark:border-white/10">
                {cafe.cuisine.map((item) => (
                  <span
                    key={item}
                    className="rounded-md bg-stone-100 px-2.5 py-1 text-[11px] font-medium capitalize text-espresso/75 dark:bg-[#251d17] dark:text-[#b8a998]"
                  >
                    {item}
                  </span>
                ))}
                {cafe.phone && (
                  <a
                    href={`tel:${cafe.phone}`}
                    className="inline-flex items-center gap-1 rounded-md border border-espresso/15 px-2.5 py-1 font-mono text-[11px] font-medium text-espresso/80 transition hover:border-espresso/30 hover:text-espresso dark:border-white/15 dark:text-[#f5efe6] dark:hover:border-white/30"
                  >
                    {cafe.phone}
                  </a>
                )}
                {cafe.website && (
                  <a
                    href={cafe.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-espresso/15 px-2.5 py-1 text-[11px] font-semibold text-caramel-ink transition hover:border-caramel/40 dark:border-white/15 dark:text-amber-400 dark:hover:border-amber-400/50"
                  >
                    <ExternalLink className="size-3" />
                    {formatLinkLabel(cafe.website)}
                  </a>
                )}
              </div>
            )}
          </div>

          <CafeAboutSection
            about={about}
            suggestHref={suggestHref}
            headingId="nearby-about-heading"
          />

          {showOpenAlternatives && (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/55 p-4 dark:border-emerald-800/50 dark:bg-emerald-950/35 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-emerald-950 dark:text-emerald-200">
                  Open nearby right now
                </h2>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200">
                  {openAlternatives.length}{" "}
                  {openAlternatives.length === 1 ? "spot" : "spots"}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-emerald-900/75 dark:text-emerald-300/80">
                Since {cafe.name} is currently closed, here are the closest open
                coffee spots nearby:
              </p>

              <ul className="mt-3 space-y-2">
                {openAlternatives.map((alt) => {
                  const rowInner = (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="size-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                          <p className="truncate font-display text-xs font-bold text-espresso group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400">
                            {alt.name}
                          </p>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
                          {formatDistance(alt.distanceKm)} from here
                          {alt.hoursSummary ? ` (${alt.hoursSummary})` : ""}
                        </p>
                      </div>
                      <ArrowUpRight className="size-3.5 shrink-0 text-espresso/40 transition group-hover:text-caramel-ink dark:text-[#b8a998]/60 dark:group-hover:text-amber-400" />
                    </>
                  );

                  if (alt.kind === "curated" && alt.slug) {
                    return (
                      <li key={alt.id}>
                        <Link
                          href={`/cafes/${alt.slug}`}
                          className="group flex items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-white px-3 py-2 text-left transition hover:border-emerald-300 dark:border-emerald-800/50 dark:bg-[#1c1612] dark:hover:border-emerald-700"
                        >
                          {rowInner}
                        </Link>
                      </li>
                    );
                  }

                  return (
                    <li key={alt.id}>
                      <button
                        type="button"
                        onClick={() => onSelectAlternative?.(alt.id)}
                        className="group flex w-full items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-white px-3 py-2 text-left transition hover:border-emerald-300 dark:border-emerald-800/50 dark:bg-[#1c1612] dark:hover:border-emerald-700 touch-manipulation"
                      >
                        {rowInner}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {schedule.days !== null && (
            <div className="lg:hidden">
              <BusinessHoursCard
                schedule={schedule}
                headingId="nearby-hours-heading-mobile"
              />
            </div>
          )}

          <SamplePhotoGallery
            key={cafe.id}
            seed={cafe.id}
            cafeName={cafe.name}
            suggestHref={suggestHref}
            spotKey={cafe.id}
            osmImage={cafe.osmImage}
            wikimediaCommons={cafe.wikimediaCommons}
            wikidataId={cafe.wikidataId}
          />

          <PopularTimesCard
            schedule={schedule}
            seed={cafe.id}
            now={now}
          />
        </div>

        <aside className="hidden min-w-0 space-y-4 lg:sticky lg:top-24 lg:block">
          <BusinessHoursCard schedule={schedule} />

          <div className="rounded-xl border border-espresso/14 bg-[#f4efe6] p-5 dark:border-white/14 dark:bg-[#191410]">
            <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
              Upgrade to a Work-rated spot
            </h2>
            <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
              Share field notes to unlock a full 5-point Work Score:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {EXTRA_LISTING_DETAILS.map((spec) => (
                <Link
                  key={spec}
                  href={suggestHref}
                  className="inline-flex items-center gap-1 rounded-md border border-dashed border-espresso/22 bg-white/85 px-2.5 py-1 text-[11px] font-medium text-espresso/80 transition hover:border-caramel/45 hover:bg-white hover:text-caramel-ink dark:border-white/18 dark:bg-[#251d17] dark:text-[#f5efe6]/85 dark:hover:border-amber-400/50 dark:hover:text-amber-400"
                >
                  <Plus className="size-2.5 text-caramel dark:text-amber-400" aria-hidden="true" />
                  {spec}
                </Link>
              ))}
            </div>
            <Link
              href={suggestHref}
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
            >
              <Plus className="size-3.5" />
              Add cafe details
            </Link>
          </div>

          <div className="rounded-xl border border-espresso/14 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612]">
            <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
              Getting there
            </h2>
            <p className="mt-0.5 mb-3 text-xs text-espresso/65 dark:text-[#b8a998]">
              Proximity estimate and live navigation via Google Maps or Apple
              Maps.
            </p>
            <DirectionsPanel
              key={cafe.id}
              cafe={{
                name: cafe.name,
                lat: cafe.lat,
                lng: cafe.lng,
                commuteNote: "",
              }}
              initialOrigin={userLocation}
              compact
              selectedMode={selectedTravelMode}
              onModeChange={setSelectedTravelMode}
            />
          </div>
        </aside>
      </div>

      {similarCafes.length > 0 && (
        <div className="mt-6">
          <SimilarCafes
            items={similarCafes}
            onSelect={onSelectAlternative}
            headingId="nearby-similar-heading"
          />
        </div>
      )}
    </section>
  );
}
