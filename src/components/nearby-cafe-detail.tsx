"use client";

import Link from "next/link";
import { useEffect } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  Plus,
} from "lucide-react";
import { BusinessHoursCard } from "@/components/business-hours-card";
import { CafeShareCopyActions } from "@/components/cafe-share-copy-actions";
import DirectionsPanel from "@/components/directions-panel";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import { SamplePhotoGallery } from "@/components/sample-photo-gallery";
import { SaveCafeButton } from "@/components/save-cafe-button";
import { trackAnalyticsEvent } from "@/lib/analytics-client";
import { distanceKm, formatDistance } from "@/lib/cafes";
import {
  buildExploreFocusUrl,
  buildSuggestUrlFromNearby,
  getOsmSchedule,
  type NearbyCafe,
} from "@/lib/nearby";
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

const MISSING_WORK_SPECS = [
  "Wi-Fi speed",
  "Outlets",
  "Noise level",
  "3-hr budget",
] as const;

export default function NearbyCafeDetail({
  cafe,
  userLocation,
  distanceOrigin = userLocation,
  totalCount,
  radiusKm,
  areaTitle = null,
  openAlternatives = [],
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

  const distance = distanceOrigin
    ? formatDistance(distanceKm(distanceOrigin, cafe))
    : null;
  const fullAddress = `${cafe.address}${cafe.city ? `, ${cafe.city}` : ""}`;
  const schedule = getOsmSchedule(cafe.openingHours, now);
  const suggestHref = buildSuggestUrlFromNearby(cafe);
  const sharePath = buildExploreFocusUrl(cafe, areaTitle ?? undefined);
  const wifiSummary = cafe.wifiTag
    ? cafe.wifiFee
      ? `${cafe.wifiTag} (${cafe.wifiFee})`
      : cafe.wifiTag
    : null;

  const knownFacts = [
    wifiSummary ? { label: "Wi-Fi", value: wifiSummary } : null,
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
      ? `${areaTitle} (${radiusKm} km radius)`
      : radiusKm !== null
        ? `Search radius: ${radiusKm} km`
        : areaTitle || "All nearby";

  const showOpenAlternatives =
    schedule.status.state === "closed" && openAlternatives.length > 0;

  return (
    <section
      id="nearby-cafe-detail"
      aria-labelledby="selected-nearby-heading"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-5 sm:py-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso/85 transition hover:border-espresso/35 hover:text-espresso dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30 touch-manipulation"
        >
          <ArrowLeft className="size-3.5" />
          Back to {totalCount} {totalCount === 1 ? "cafe" : "cafes"}
        </button>

        <span className="rounded-md border border-espresso/12 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-espresso/70 dark:border-white/14 dark:bg-[#1c1612] dark:text-[#b8a998]">
          {areaBadgeLabel}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="order-1 min-w-0 rounded-xl border border-espresso/18 bg-white p-4 shadow-[0_10px_24px_-12px_rgba(35,26,18,0.16)] dark:border-white/14 dark:bg-[#1c1612] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:p-5 sm:shadow-[5px_5px_0_0_rgba(35,26,18,0.08)] lg:order-2 lg:self-start">
          <DirectionsPanel
            key={cafe.id}
            cafe={{
              name: cafe.name,
              lat: cafe.lat,
              lng: cafe.lng,
              commuteNote: "",
            }}
            initialOrigin={userLocation}
            prioritizeMap
            mapClassName="h-[280px] sm:h-[420px] lg:h-[480px]"
          />
        </div>

        <aside className="order-2 min-w-0 space-y-4 lg:order-1 lg:self-start">
          <div className="rounded-xl border border-espresso/14 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <OsmStatusBadge status={schedule.status} />
                {distance && (
                  <span className="rounded-md bg-amber-100/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-950 dark:bg-amber-950/60 dark:text-amber-300">
                    {distance} {userLocation ? "from you" : "from search"}
                  </span>
                )}
              </div>
              <SaveCafeButton cafe={toSavedFromNearby(cafe)} variant="pill" />
            </div>

            <h1
              id="selected-nearby-heading"
              className="mt-3 break-words font-display text-3xl font-bold leading-[1.08] tracking-tight text-espresso dark:text-[#f5efe6]"
            >
              {cafe.name}
            </h1>

            <p className="mt-2 text-sm leading-snug text-espresso/70 dark:text-[#b8a998]">
              {fullAddress}
            </p>

            {/* Quick Utility Actions */}
            <div className="mt-3.5">
              <CafeShareCopyActions
                cafeName={cafe.name}
                fullAddress={fullAddress}
                sharePath={sharePath}
              />
            </div>

            {knownFacts.length > 0 && (
              <div className="mt-4 border-t border-espresso/10 pt-4 dark:border-white/10">
                <dl className="divide-y divide-espresso/8 text-sm dark:divide-white/8">
                  {knownFacts.map((fact) => (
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

          <BusinessHoursCard schedule={schedule} />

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

          <div className="rounded-xl border border-espresso/14 bg-[#f4efe6] p-5 dark:border-white/14 dark:bg-[#191410]">
            <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
              Help complete this listing
            </h2>
            <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
              Visited recently? Tap a missing detail to contribute:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {MISSING_WORK_SPECS.map((spec) => (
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
        </aside>
      </div>
    </section>
  );
}
