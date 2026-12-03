"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  Plus,
} from "lucide-react";
import { BusinessHoursCard } from "@/components/business-hours-card";
import DirectionsPanel from "@/components/directions-panel";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import { SamplePhotoGallery } from "@/components/sample-photo-gallery";
import { SaveCafeButton } from "@/components/save-cafe-button";
import { distanceKm, formatDistance } from "@/lib/cafes";
import {
  buildSuggestUrlFromNearby,
  getOsmSchedule,
  type NearbyCafe,
} from "@/lib/nearby";
import { toSavedFromNearby } from "@/lib/saved-cafes";

interface NearbyCafeDetailProps {
  cafe: NearbyCafe;
  userLocation: { lat: number; lng: number } | null;
  distanceOrigin?: { lat: number; lng: number } | null;
  totalCount: number;
  radiusKm: number | null;
  now?: Date | null;
  onClose: () => void;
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
  now = null,
  onClose,
}: NearbyCafeDetailProps) {
  const distance = distanceOrigin
    ? formatDistance(distanceKm(distanceOrigin, cafe))
    : null;
  const schedule = getOsmSchedule(cafe.openingHours, now);
  const suggestHref = buildSuggestUrlFromNearby(cafe);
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
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso/85 transition hover:border-espresso/35 hover:text-espresso"
        >
          <ArrowLeft className="size-3.5" />
          Back to {totalCount} {totalCount === 1 ? "cafe" : "cafes"}
        </button>

        <span className="rounded-md border border-espresso/12 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-espresso/70">
          {radiusKm !== null ? `Within ${radiusKm} km` : "All nearby"}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="order-1 min-w-0 rounded-xl border border-espresso/18 bg-white p-4 shadow-[0_10px_24px_-12px_rgba(35,26,18,0.16)] sm:p-5 sm:shadow-[5px_5px_0_0_rgba(35,26,18,0.08)] lg:order-2 lg:self-start">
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
          <div className="rounded-xl border border-espresso/14 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <OsmStatusBadge status={schedule.status} />
              </div>
              <div className="flex items-center gap-1.5">
                {distance && (
                  <span className="rounded-md bg-amber-100/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-950">
                    {distance} away
                  </span>
                )}
                <SaveCafeButton cafe={toSavedFromNearby(cafe)} variant="pill" />
              </div>
            </div>

            <h1
              id="selected-nearby-heading"
              className="mt-3 font-display text-3xl font-bold leading-[1.08] tracking-tight text-espresso"
            >
              {cafe.name}
            </h1>

            <p className="mt-2 text-sm leading-snug text-espresso/70">
              {cafe.address}
              {cafe.city ? `, ${cafe.city}` : ""}
            </p>

            {knownFacts.length > 0 && (
              <div className="mt-4 border-t border-espresso/10 pt-4">
                <dl className="divide-y divide-espresso/8 text-sm">
                  {knownFacts.map((fact) => (
                    <div
                      key={fact.label}
                      className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <dt className="text-xs font-medium text-espresso/60">
                        {fact.label}
                      </dt>
                      <dd className="text-right text-xs font-semibold text-espresso">
                        {fact.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {(cafe.cuisine.length > 0 || cafe.phone || cafe.website) && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-espresso/10 pt-4">
                {cafe.cuisine.map((item) => (
                  <span
                    key={item}
                    className="rounded-md bg-stone-100 px-2.5 py-1 text-[11px] font-medium capitalize text-espresso/75"
                  >
                    {item}
                  </span>
                ))}
                {cafe.phone && (
                  <a
                    href={`tel:${cafe.phone}`}
                    className="inline-flex items-center gap-1 rounded-md border border-espresso/15 px-2.5 py-1 font-mono text-[11px] font-medium text-espresso/80 transition hover:border-espresso/30 hover:text-espresso"
                  >
                    {cafe.phone}
                  </a>
                )}
                {cafe.website && (
                  <a
                    href={cafe.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-espresso/15 px-2.5 py-1 text-[11px] font-semibold text-caramel-ink transition hover:border-caramel/40"
                  >
                    <ExternalLink className="size-3" />
                    {formatLinkLabel(cafe.website)}
                  </a>
                )}
              </div>
            )}
          </div>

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

          <BusinessHoursCard schedule={schedule} />

          <div className="rounded-xl border border-espresso/14 bg-[#f4efe6] p-5">
            <h2 className="font-display text-base font-bold text-espresso">
              Help complete this listing
            </h2>
            <p className="mt-1 text-xs leading-5 text-espresso/70">
              Visited recently? Help fellow coffee goers by adding:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {MISSING_WORK_SPECS.map((spec) => (
                <span
                  key={spec}
                  className="rounded-md border border-dashed border-espresso/20 bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-espresso/75"
                >
                  {spec}
                </span>
              ))}
            </div>
            <Link
              href={suggestHref}
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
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
