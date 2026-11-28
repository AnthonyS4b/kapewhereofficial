"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Coffee,
  ExternalLink,
  MapPin,
  Phone,
  Plus,
  Snowflake,
  Trees,
  Wifi,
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
      ? `${cafe.wifiTag} · ${cafe.wifiFee}`
      : cafe.wifiTag
    : null;

  const knownFacts = [
    wifiSummary
      ? { icon: Wifi, label: "Wi-Fi", value: wifiSummary }
      : null,
    cafe.aircon !== null
      ? {
          icon: Snowflake,
          label: "Aircon",
          value: cafe.aircon ? "Air-conditioned" : "No aircon / open-air",
        }
      : null,
    cafe.outdoorSeating !== null
      ? {
          icon: Trees,
          label: "Seating",
          value: cafe.outdoorSeating ? "Outdoor seating available" : "Indoor only",
        }
      : null,
  ].filter(
    (item): item is { icon: typeof Wifi; label: string; value: string } =>
      item !== null,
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
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-espresso/15 bg-white px-3.5 text-xs font-semibold text-espresso/85 shadow-sm transition hover:border-espresso/30 hover:text-espresso"
        >
          <ArrowLeft className="size-3.5" />
          Back to {totalCount} {totalCount === 1 ? "cafe" : "cafes"}
        </button>

        <span className="rounded-full bg-stone-100 px-2.5 py-1 font-mono text-[11px] font-medium text-espresso/65">
          {radiusKm !== null ? `Within ${radiusKm} km` : "All nearby"}
        </span>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[350px_minmax(0,1fr)]">
        <div className="order-1 rounded-2xl border border-espresso/10 bg-white p-4 shadow-sm sm:p-5 lg:order-2 lg:self-start">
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
            mapClassName="h-[340px] sm:h-[430px] lg:h-[480px]"
          />
        </div>

        <aside className="order-2 space-y-4 lg:order-1 lg:self-start">
          <div className="rounded-2xl border border-espresso/10 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <OsmStatusBadge status={schedule.status} />
              </div>
              <div className="flex items-center gap-1.5">
                {distance && (
                  <span className="rounded-full bg-amber-100/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-950">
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

            <p className="mt-2 flex items-start gap-1.5 text-sm leading-snug text-espresso/70">
              <MapPin className="mt-0.5 size-4 shrink-0 text-caramel" />
              <span>
                {cafe.address}
                {cafe.city ? `, ${cafe.city}` : ""}
              </span>
            </p>

            {knownFacts.length > 0 && (
              <div className="mt-4 border-t border-espresso/10 pt-4">
                <dl className="divide-y divide-espresso/8 text-sm">
                  {knownFacts.map((fact) => {
                    const Icon = fact.icon;
                    return (
                      <div
                        key={fact.label}
                        className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                      >
                        <dt className="flex items-center gap-2 text-xs font-medium text-espresso/60">
                          <Icon className="size-3.5 text-caramel" />
                          {fact.label}
                        </dt>
                        <dd className="text-right text-xs font-semibold text-espresso">
                          {fact.value}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            )}

            {(cafe.cuisine.length > 0 || cafe.phone || cafe.website) && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-espresso/10 pt-4">
                {cafe.cuisine.map((item) => (
                  <span
                    key={item}
                    className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium capitalize text-espresso/75"
                  >
                    {item}
                  </span>
                ))}
                {cafe.phone && (
                  <a
                    href={`tel:${cafe.phone}`}
                    className="inline-flex items-center gap-1 rounded-full border border-espresso/15 px-2.5 py-1 font-mono text-[11px] font-medium text-espresso/80 transition hover:border-espresso/30 hover:text-espresso"
                  >
                    <Phone className="size-3 text-caramel" />
                    {cafe.phone}
                  </a>
                )}
                {cafe.website && (
                  <a
                    href={cafe.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-espresso/15 px-2.5 py-1 text-[11px] font-semibold text-caramel-ink transition hover:border-caramel/40"
                  >
                    <ExternalLink className="size-3" />
                    {formatLinkLabel(cafe.website)}
                  </a>
                )}
              </div>
            )}
          </div>

          <SamplePhotoGallery
            seed={cafe.id}
            cafeName={cafe.name}
            suggestHref={suggestHref}
          />

          <BusinessHoursCard schedule={schedule} />

          <div className="rounded-2xl border border-espresso/10 bg-[#f4efe6] p-5">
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
                  className="rounded-full border border-dashed border-espresso/20 bg-white/70 px-2.5 py-0.5 text-[11px] font-medium text-espresso/70"
                >
                  {spec}
                </span>
              ))}
            </div>
            <Link
              href={suggestHref}
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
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
