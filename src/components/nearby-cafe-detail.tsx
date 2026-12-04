"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Share2,
} from "lucide-react";
import { BusinessHoursCard } from "@/components/business-hours-card";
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
  const [copiedAction, setCopiedAction] = useState<"share" | "address" | null>(
    null,
  );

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

  function markCopied(kind: "share" | "address") {
    setCopiedAction(kind);
    window.setTimeout(() => {
      setCopiedAction((cur) => (cur === kind ? null : cur));
    }, 1800);
  }

  async function handleShare() {
    const shareUrl = `${window.location.origin}${buildExploreFocusUrl(
      cafe,
      areaTitle ?? undefined,
    )}`;

    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: `${cafe.name} on KapeWhere`,
          text: `${cafe.name} — ${fullAddress}`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      markCopied("share");
    } catch {
      // Clipboard blocked in unsupported contexts.
    }
  }

  async function handleCopyAddress() {
    try {
      await navigator.clipboard.writeText(`${cafe.name}, ${fullAddress}`);
      markCopied("address");
    } catch {
      // Clipboard blocked in unsupported contexts.
    }
  }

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
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso/85 transition hover:border-espresso/35 hover:text-espresso touch-manipulation"
        >
          <ArrowLeft className="size-3.5" />
          Back to {totalCount} {totalCount === 1 ? "cafe" : "cafes"}
        </button>

        <span className="rounded-md border border-espresso/12 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-espresso/70">
          {areaBadgeLabel}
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
                {distance && (
                  <span className="rounded-md bg-amber-100/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-950">
                    {distance} {userLocation ? "from you" : "from search"}
                  </span>
                )}
              </div>
              <SaveCafeButton cafe={toSavedFromNearby(cafe)} variant="pill" />
            </div>

            <h1
              id="selected-nearby-heading"
              className="mt-3 break-words font-display text-3xl font-bold leading-[1.08] tracking-tight text-espresso"
            >
              {cafe.name}
            </h1>

            <p className="mt-2 text-sm leading-snug text-espresso/70">
              {fullAddress}
            </p>

            {/* Quick Utility Actions */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-espresso/14 bg-[#faf7f2] px-2.5 text-xs font-medium text-espresso/85 transition hover:border-espresso/30 hover:bg-white touch-manipulation"
              >
                {copiedAction === "share" ? (
                  <>
                    <Check
                      className="size-3.5 text-emerald-700"
                      aria-hidden="true"
                    />
                    Link copied
                  </>
                ) : (
                  <>
                    <Share2
                      className="size-3.5 text-caramel"
                      aria-hidden="true"
                    />
                    Share
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleCopyAddress()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-espresso/14 bg-[#faf7f2] px-2.5 text-xs font-medium text-espresso/85 transition hover:border-espresso/30 hover:bg-white touch-manipulation"
              >
                {copiedAction === "address" ? (
                  <>
                    <Check
                      className="size-3.5 text-emerald-700"
                      aria-hidden="true"
                    />
                    Address copied
                  </>
                ) : (
                  <>
                    <Copy
                      className="size-3.5 text-espresso/60"
                      aria-hidden="true"
                    />
                    Copy address
                  </>
                )}
              </button>
            </div>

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

          {showOpenAlternatives && (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/55 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-emerald-950">
                  Open nearby right now
                </h2>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-900">
                  {openAlternatives.length}{" "}
                  {openAlternatives.length === 1 ? "spot" : "spots"}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-emerald-900/75">
                Since {cafe.name} is currently closed, here are the closest open
                coffee spots nearby:
              </p>

              <ul className="mt-3 space-y-2">
                {openAlternatives.map((alt) => {
                  const rowInner = (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="size-1.5 shrink-0 rounded-full bg-emerald-600" />
                          <p className="truncate font-display text-xs font-bold text-espresso group-hover:text-caramel-ink">
                            {alt.name}
                          </p>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-espresso/60">
                          {formatDistance(alt.distanceKm)} from here
                          {alt.hoursSummary ? ` (${alt.hoursSummary})` : ""}
                        </p>
                      </div>
                      <ArrowUpRight className="size-3.5 shrink-0 text-espresso/40 transition group-hover:text-caramel-ink" />
                    </>
                  );

                  if (alt.kind === "curated" && alt.slug) {
                    return (
                      <li key={alt.id}>
                        <Link
                          href={`/cafes/${alt.slug}`}
                          className="group flex items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-white px-3 py-2 text-left transition hover:border-emerald-300"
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
                        className="group flex w-full items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-white px-3 py-2 text-left transition hover:border-emerald-300 touch-manipulation"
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

          <div className="rounded-xl border border-espresso/14 bg-[#f4efe6] p-5">
            <h2 className="font-display text-base font-bold text-espresso">
              Help complete this listing
            </h2>
            <p className="mt-1 text-xs leading-5 text-espresso/70">
              Visited recently? Tap a missing detail to contribute:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {MISSING_WORK_SPECS.map((spec) => (
                <Link
                  key={spec}
                  href={suggestHref}
                  className="inline-flex items-center gap-1 rounded-md border border-dashed border-espresso/22 bg-white/85 px-2.5 py-1 text-[11px] font-medium text-espresso/80 transition hover:border-caramel/45 hover:bg-white hover:text-caramel-ink"
                >
                  <Plus className="size-2.5 text-caramel" aria-hidden="true" />
                  {spec}
                </Link>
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
