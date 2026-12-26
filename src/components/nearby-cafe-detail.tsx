"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore, type ComponentType } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  Car,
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
import { AppleMapsIcon, GoogleMapsIcon } from "@/components/maps-brand-icons";
import NearbyLocationCard from "@/components/nearby-location-card";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import { PopularTimesCard } from "@/components/popular-times-card";
import { SamplePhotoGallery } from "@/components/sample-photo-gallery";
import { SaveCafeButton } from "@/components/save-cafe-button";
import { SimilarCafes } from "@/components/similar-cafes";
import { WorkScoreContributionDrawer } from "@/components/work-score-contribution-drawer";
import { WorkScoreProgressCard } from "@/components/work-score-progress-card";
import { trackAnalyticsEvent } from "@/lib/analytics-client";
import { useAuthSession } from "@/lib/auth-client";
import { buildNearbyAbout } from "@/lib/cafe-about";
import type { SimilarCafeItem } from "@/lib/similar-cafes";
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
import {
  WORK_SCORE_TOTAL_FIELDS,
  resolveWorkScoreFieldStatuses,
  type ContributionDraftState,
  type WorkScoreFieldKey,
} from "@/lib/work-score-notes";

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

const CORE_SPEC_ICONS: Record<
  "wifi" | "outlets" | "noise" | "budget",
  ComponentType<{ className?: string }>
> = {
  wifi: Wifi,
  outlets: Plug,
  noise: Volume2,
  budget: Banknote,
};

const SUBMITTED_NOTES_EVENT = "kapewhere:spot-submitted-change";

function subscribeSubmittedNotes(callback: () => void) {
  window.addEventListener(SUBMITTED_NOTES_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SUBMITTED_NOTES_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function readSubmittedNoteRaw(
  userId: string | undefined,
  cafeId: string,
): string | null {
  if (!userId || typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(
      `kapewhere:spot-submitted:${userId}:${cafeId}`,
    );
  } catch {
    return null;
  }
}

function writeSubmittedNoteForUser(
  userId: string | undefined,
  cafeId: string,
  draft: ContributionDraftState,
) {
  if (!userId || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      `kapewhere:spot-submitted:${userId}:${cafeId}`,
      JSON.stringify(draft),
    );
    window.dispatchEvent(new Event(SUBMITTED_NOTES_EVENT));
  } catch {
    // Ignore quota/private-mode errors.
  }
}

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

  const auth = useAuthSession();
  const [selectedTravelMode, setSelectedTravelMode] =
    useState<TravelMode | null>(null);
  const [drawerState, setDrawerState] = useState<{
    open: boolean;
    focusField: WorkScoreFieldKey | null;
  }>({ open: false, focusField: null });
  const [submittedBySpot, setSubmittedBySpot] = useState<
    Record<string, ContributionDraftState>
  >({});

  const storedSubmittedRaw = useSyncExternalStore(
    subscribeSubmittedNotes,
    () => readSubmittedNoteRaw(auth.user?.id, cafe.id),
    () => null,
  );
  const storedSubmittedDraft = useMemo<ContributionDraftState | null>(() => {
    if (!storedSubmittedRaw) return null;
    try {
      return JSON.parse(storedSubmittedRaw) as ContributionDraftState;
    } catch {
      return null;
    }
  }, [storedSubmittedRaw]);

  function openContributionDrawer(focusField: WorkScoreFieldKey | null = null) {
    setDrawerState({ open: true, focusField });
  }

  function handleContributionSubmitted(draft: ContributionDraftState) {
    setSubmittedBySpot((prev) => ({ ...prev, [cafe.id]: draft }));
    writeSubmittedNoteForUser(auth.user?.id, cafe.id, draft);
  }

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
  const submittedDraft = submittedBySpot[cafe.id] ?? storedSubmittedDraft;
  const hasPendingSubmission = submittedDraft !== null;
  const { fields: allFieldStatuses, completedCount } =
    resolveWorkScoreFieldStatuses(cafe, submittedDraft);

  const workSpecTiles = allFieldStatuses
    .filter(
      (
        field,
      ): field is typeof field & {
        key: "wifi" | "outlets" | "noise" | "budget";
      } => field.group === "core",
    )
    .map((field) => ({
      key: field.key,
      label: field.label,
      value: field.displayValue,
      known: field.known,
      pending: field.pending,
      icon: CORE_SPEC_ICONS[field.key],
    }));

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

  const firstMissingCore =
    workSpecTiles.find((spec) => !spec.known)?.key ?? "wifi";

  // From the area center to itself the estimate is meaningless; skip the row
  // until a real user location provides a distance.
  const showDistanceBlock =
    distance !== null &&
    !(rawDistanceKm !== null && rawDistanceKm < 0.05 && !userLocation);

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
          className="-ml-1.5 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-1.5 text-xs font-semibold text-espresso/70 transition hover:bg-espresso/[0.04] hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/[0.06] dark:hover:text-[#f5efe6] touch-manipulation sm:h-9"
        >
          <ArrowLeft className="size-4 sm:size-3.5" />
          Back to {totalCount} {totalCount === 1 ? "cafe" : "cafes"}
        </button>

        <span
          title={areaBadgeLabel}
          className="min-w-0 truncate font-mono text-xs font-medium text-espresso/65 dark:text-[#b8a998]/85"
        >
          {areaBadgeLabel}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="min-w-0 space-y-5">
          <div className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(35,26,18,0.05),0_18px_44px_-30px_rgba(35,26,18,0.4)] dark:bg-[#1c1612] dark:shadow-none dark:ring-1 dark:ring-white/10 sm:p-6">
            {/* Status + utility actions: keep Share, Copy address, and Save tucked in the corner. */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <OsmStatusBadge status={schedule.status} />
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <CafeShareCopyActions
                  cafeName={cafe.name}
                  fullAddress={fullAddress}
                  sharePath={sharePath}
                  variant="icon"
                />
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

            {showDistanceBlock && (
              <div className="mt-4 sm:flex sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    title={
                      userLocation
                        ? "Estimated travel from your location"
                        : "Estimated travel from selected area center"
                    }
                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-100/70 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-amber-950 dark:bg-amber-950/45 dark:text-amber-200"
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
                  <span className="text-xs font-medium text-espresso/65 dark:text-[#b8a998]/85">
                    {userLocation ? "from your location" : "from area center"}
                  </span>
                </div>

                <div
                  role="group"
                  aria-label="Travel mode"
                  className="mt-2 grid grid-cols-3 gap-1 rounded-full bg-stone-100/80 p-0.5 dark:bg-[#251d17] sm:mt-0 sm:inline-grid sm:w-auto sm:gap-0.5 sm:p-1"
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
                        className={`inline-flex h-10 items-center justify-center gap-1 whitespace-nowrap rounded-full text-xs font-semibold transition touch-manipulation sm:h-7 sm:gap-1 sm:px-3 ${active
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

            {/* Navigation handoff: clean pair of map buttons beneath the mode selector. */}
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
                className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-espresso px-3 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 sm:h-10 sm:w-auto sm:gap-2 sm:px-4"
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
                className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-stone-100/80 px-3 text-xs font-semibold text-espresso transition hover:bg-stone-200/70 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:bg-[#2d241c] sm:h-10 sm:w-auto sm:gap-2 sm:px-4"
              >
                <AppleMapsIcon className="h-3.5 w-auto shrink-0" />
                <span>Apple Maps</span>
                <ExternalLink
                  className="hidden size-3.5 shrink-0 opacity-60 sm:block"
                  aria-hidden="true"
                />
              </a>
            </div>

            {/* Above-the-fold Work & Stay Specs */}
            <div className="mt-5 border-t border-espresso/10 pt-4 dark:border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-espresso/65 dark:text-[#b8a998]">
                    Work &amp; stay specs
                  </p>
                  <span className="rounded-full bg-stone-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-espresso/70 dark:bg-[#251d17] dark:text-[#b8a998]">
                    {completedCount}/{WORK_SCORE_TOTAL_FIELDS} notes
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openContributionDrawer(firstMissingCore)}
                  className="-mr-2 inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300 touch-manipulation"
                >
                  <span className="hidden min-[360px]:inline">Been here? </span>
                  Verify specs
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {workSpecTiles.map((spec) => {
                  const Icon = spec.icon;
                  if (spec.known) {
                    return (
                      <button
                        key={spec.key}
                        type="button"
                        onClick={() => openContributionDrawer(spec.key)}
                        className="group border-t border-espresso/12 pt-2.5 text-left transition hover:border-caramel/40 dark:border-white/12 dark:hover:border-amber-400/40 touch-manipulation"
                      >
                        <p className="flex items-center gap-1.5 text-xs font-medium text-espresso/65 dark:text-[#b8a998]">
                          <Icon className="size-3 text-caramel dark:text-amber-400" aria-hidden="true" />
                          <span>{spec.label}</span>
                          {spec.pending && (
                            <span className="ml-auto rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Pending
                            </span>
                          )}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-espresso transition group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-300">
                          {spec.value}
                        </p>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={spec.key}
                      type="button"
                      onClick={() => openContributionDrawer(spec.key)}
                      aria-label={`Add ${spec.label.toLowerCase()} details`}
                      className="group flex flex-col justify-between border-t border-espresso/12 pt-2.5 text-left transition hover:border-caramel/45 dark:border-white/12 dark:hover:border-amber-400/45 touch-manipulation"
                    >
                      <p className="flex items-center gap-1.5 text-xs font-medium text-espresso/65 dark:text-[#b8a998]">
                        <Icon className="size-3 text-espresso/45 transition group-hover:text-caramel dark:text-[#b8a998]/70 dark:group-hover:text-amber-400" aria-hidden="true" />
                        {spec.label}
                      </p>
                      <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-espresso/65 transition group-hover:text-caramel-ink dark:text-[#b8a998] dark:group-hover:text-amber-400">
                        <Plus className="size-3" aria-hidden="true" />
                        Add details
                      </p>
                    </button>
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
                      <dt className="text-xs font-medium text-espresso/65 dark:text-[#b8a998]">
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
                    className="rounded-md bg-stone-100 px-2.5 py-1 text-xs font-medium capitalize text-espresso/75 dark:bg-[#251d17] dark:text-[#b8a998]"
                  >
                    {item}
                  </span>
                ))}
                {cafe.phone && (
                  <a
                    href={`tel:${cafe.phone}`}
                    className="inline-flex items-center gap-1 font-mono text-xs font-medium text-espresso/70 underline decoration-espresso/20 underline-offset-2 transition hover:text-espresso dark:text-[#b8a998] dark:decoration-white/20 dark:hover:text-[#f5efe6]"
                  >
                    {cafe.phone}
                  </a>
                )}
                {cafe.website && (
                  <a
                    href={cafe.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2 transition hover:text-espresso dark:text-amber-400 dark:decoration-amber-400/30 dark:hover:text-amber-300"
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
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200">
                  {openAlternatives.length}{" "}
                  {openAlternatives.length === 1 ? "spot" : "spots"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-emerald-900/75 dark:text-emerald-300/80">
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
                        <p className="mt-0.5 truncate text-xs text-espresso/65 dark:text-[#b8a998]">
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
                variant="flat"
                collapsible
              />
            </div>
          )}

          <div className="lg:hidden">
            <WorkScoreProgressCard
              fields={allFieldStatuses}
              completedCount={completedCount}
              hasPendingSubmission={hasPendingSubmission}
              onOpenDrawer={(field) => openContributionDrawer(field ?? null)}
            />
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

          <PopularTimesCard
            schedule={schedule}
            seed={cafe.id}
            now={now}
          />
        </div>

        <aside className="hidden min-w-0 space-y-4 lg:sticky lg:top-24 lg:block">
          <BusinessHoursCard schedule={schedule} />

          <WorkScoreProgressCard
            fields={allFieldStatuses}
            completedCount={completedCount}
            hasPendingSubmission={hasPendingSubmission}
            onOpenDrawer={(field) => openContributionDrawer(field ?? null)}
          />

          <NearbyLocationCard
            key={cafe.id}
            cafe={{
              name: cafe.name,
              lat: cafe.lat,
              lng: cafe.lng,
            }}
            fullAddress={fullAddress}
            suggestHref={suggestHref}
          />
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

      <WorkScoreContributionDrawer
        open={drawerState.open}
        cafe={cafe}
        fullAddress={fullAddress}
        areaTitle={areaTitle}
        sharePath={sharePath}
        suggestHref={suggestHref}
        focusField={drawerState.focusField}
        submittedDraft={submittedDraft}
        hasPendingSubmission={hasPendingSubmission}
        onClose={() => setDrawerState({ open: false, focusField: null })}
        onSubmitted={handleContributionSubmitted}
      />
    </section>
  );
}
