"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  Car,
  ExternalLink,
  Footprints,
  Loader2,
  LocateFixed,
  MapPin,
  Motorbike,
  Navigation,
} from "lucide-react";

import { AppleMapsIcon, GoogleMapsIcon } from "@/components/maps-brand-icons";
import { trackAnalyticsEvent } from "@/lib/analytics-client";
import { distanceKm, formatDistance } from "@/lib/cafes";
import {
  buildAppleMapsDirectionsUrl,
  buildGoogleMapsDirectionsUrl,
  estimateTravelMinutes,
  formatTravelDuration,
  recommendedTravelMode,
  travelModeVerb,
  type TravelMode,
} from "@/lib/routing";

interface Origin {
  lat: number;
  lng: number;
}

interface DirectionsPanelProps {
  cafe: {
    name: string;
    lat: number;
    lng: number;
    commuteNote: string;
  };
  initialOrigin?: Origin | null;
  compact?: boolean;
  selectedMode?: TravelMode | null;
  onModeChange?: (mode: TravelMode) => void;
}

export default function DirectionsPanel({
  cafe,
  initialOrigin = null,
  compact = false,
  selectedMode,
  onModeChange,
}: DirectionsPanelProps) {
  const [internalMode, setInternalMode] = useState<TravelMode | null>(null);
  const manualMode = selectedMode !== undefined ? selectedMode : internalMode;
  const setManualMode = (next: TravelMode) => {
    setInternalMode(next);
    onModeChange?.(next);
  };
  const [manualOrigin, setManualOrigin] = useState<Origin | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const geoRequestIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      geoRequestIdRef.current += 1;
    };
  }, []);

  const origin = locating ? null : (manualOrigin ?? initialOrigin);
  const straightLineKm = origin ? distanceKm(origin, cafe) : null;
  const mode: TravelMode =
    manualMode ??
    (straightLineKm !== null
      ? recommendedTravelMode(straightLineKm)
      : "walking");
  const estimatedMinutes =
    straightLineKm !== null ? estimateTravelMinutes(straightLineKm, mode) : null;

  const checkDistance = useCallback(() => {
    const geoId = ++geoRequestIdRef.current;

    if (!("geolocation" in navigator)) {
      setLocating(false);
      setGeoError("Geolocation isn't available in this browser.");
      return;
    }

    setLocating(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!mountedRef.current || geoId !== geoRequestIdRef.current) return;
        setManualOrigin({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setGeoError(null);
        setLocating(false);
      },
      (geoErr) => {
        if (!mountedRef.current || geoId !== geoRequestIdRef.current) return;
        const insecureContext =
          typeof window !== "undefined" && !window.isSecureContext;
        const message = insecureContext
          ? "Browser GPS requires HTTPS on mobile. Open Google Maps or Apple Maps directly instead."
          : geoErr.code === geoErr.PERMISSION_DENIED
            ? "Location permission denied. You can still open Google Maps or Apple Maps directly."
            : geoErr.code === geoErr.TIMEOUT
              ? "Getting your location timed out. Try again or open Google Maps or Apple Maps."
              : "Could not read your location. Open Google Maps or Apple Maps directly instead.";

        setGeoError(message);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }, []);

  const googleMapsUrl = buildGoogleMapsDirectionsUrl(cafe, origin, mode);
  const appleMapsUrl = buildAppleMapsDirectionsUrl(cafe, origin, mode);

  const trackExternalDirections = () => {
    trackAnalyticsEvent({
      eventType: "directions_request",
      cafeName: cafe.name,
      lat: cafe.lat,
      lng: cafe.lng,
    });
  };

  return (
    <div className={compact ? "space-y-3" : "mt-4 space-y-4"}>
      {cafe.commuteNote && (
        <div className="flex gap-3 rounded-xl border border-emerald-200/70 bg-[#eef3ea] p-4 dark:border-emerald-800/45 dark:bg-emerald-950/35">
          <Navigation
            className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-400"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
              Commute &amp; arrival note
            </p>
            <p className="mt-1 text-sm leading-6 text-espresso/80 dark:text-[#e7ddd0]">
              {cafe.commuteNote}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-espresso/12 bg-stone-50/75 p-4 dark:border-white/12 dark:bg-[#251d17]/75">
        <div
          className={`flex flex-col gap-3 ${
            compact ? "" : "sm:flex-row sm:items-center sm:justify-between"
          }`}
        >
          <div className="min-w-0">
            {straightLineKm !== null && estimatedMinutes !== null ? (
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-caramel-ink dark:text-amber-400">
                  Estimated travel
                </p>
                <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-espresso dark:text-[#f5efe6]">
                  ~{formatTravelDuration(estimatedMinutes)}{" "}
                  {travelModeVerb(mode)} ·{" "}
                  {formatDistance(straightLineKm)}
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-espresso dark:text-[#f5efe6]">
                  Turn-by-turn navigation
                </p>
                <p className="mt-0.5 text-xs text-espresso/65 dark:text-[#b8a998]">
                  Hand off to Google Maps or Apple Maps for live PH traffic,
                  sidewalks, and transit.
                </p>
              </div>
            )}
          </div>

          <div
            className={`inline-flex self-start rounded-lg border border-espresso/15 bg-white p-0.5 dark:border-white/14 dark:bg-[#1c1612] ${
              compact ? "" : "sm:self-auto"
            }`}
            role="group"
            aria-label="Travel mode"
          >
            <ModeButton
              active={mode === "walking"}
              onClick={() => setManualMode("walking")}
            >
              <Footprints className="size-3.5" />
              Walk
            </ModeButton>
            <ModeButton
              active={mode === "two_wheeler"}
              onClick={() => setManualMode("two_wheeler")}
            >
              <Motorbike className="size-3.5" />
              2-wheeler
            </ModeButton>
            <ModeButton
              active={mode === "driving"}
              onClick={() => setManualMode("driving")}
            >
              <Car className="size-3.5" />
              Drive
            </ModeButton>
          </div>
        </div>

        <div
          className={`mt-3.5 flex flex-col gap-2 ${
            compact ? "" : "sm:flex-row sm:flex-wrap sm:items-center"
          }`}
        >
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={trackExternalDirections}
            className={`inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 ${
              compact ? "" : "sm:w-auto"
            }`}
          >
            <GoogleMapsIcon className="h-3.5 w-auto shrink-0" />
            <span>Open in Google Maps</span>
            <ExternalLink className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
          </a>

          <a
            href={appleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={trackExternalDirections}
            className={`inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-espresso/18 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/35 hover:bg-stone-50 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30 ${
              compact ? "" : "sm:w-auto"
            }`}
          >
            <AppleMapsIcon className="h-3.5 w-auto shrink-0" />
            <span>Open in Apple Maps</span>
            <ExternalLink className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={checkDistance}
            disabled={locating}
            className={`inline-flex h-10 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-espresso/16 bg-white px-3.5 text-xs font-semibold text-espresso/80 transition hover:border-espresso/30 hover:text-espresso disabled:opacity-60 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30 ${
              compact ? "" : "sm:w-auto"
            } touch-manipulation`}
          >
            {locating ? (
              <Loader2 className="size-3.5 shrink-0 animate-spin text-caramel dark:text-amber-400" />
            ) : (
              <LocateFixed className="size-3.5 shrink-0 text-caramel dark:text-amber-400" />
            )}
            {locating
              ? "Locating…"
              : origin
                ? "Refresh distance"
                : "Check distance from me"}
          </button>
        </div>

        {geoError && (
          <p
            role="alert"
            className="mt-2.5 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertCircle className="size-3.5 shrink-0" />
            <span>{geoError}</span>
          </p>
        )}

        <p className="mt-2.5 flex items-start gap-1.5 font-mono text-[10px] leading-4 text-espresso/50 dark:text-[#b8a998]/75">
          <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
          <span>
            {cafe.lat.toFixed(5)}, {cafe.lng.toFixed(5)} · GPS stays in-session
          </span>
        </p>
      </div>
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition ${
        active
          ? "bg-espresso text-cream shadow-sm dark:bg-amber-400 dark:text-[#14100d]"
          : "text-espresso/65 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
      }`}
    >
      {children}
    </button>
  );
}
