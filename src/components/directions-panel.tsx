"use client";

import dynamic from "next/dynamic";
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
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Footprints,
  Loader2,
  LocateFixed,
  Navigation,
  RefreshCw,
} from "lucide-react";

import { trackAnalyticsEvent } from "@/lib/analytics-client";
import { distanceKm, formatDistance } from "@/lib/cafes";
import {
  START_DIRECTIONS_EVENT,
  type RouteResult,
  type TravelMode,
} from "@/lib/routing";

const RouteMap = dynamic(() => import("@/components/route-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[260px] place-items-center bg-[#e9e3d8] text-sm text-espresso/60 sm:h-[320px]">
      Loading map…
    </div>
  ),
});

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
  prioritizeMap?: boolean;
  mapClassName?: string;
}

type Status = "idle" | "locating" | "routing" | "ready" | "error";

/** Errors returned by our own API carry a safe, user-facing message. */
class RouteRequestError extends Error {}

function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));

  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}

function estimateMinutes(km: number, mode: TravelMode): number {
  const speed = mode === "walking" ? 4.5 : 22;
  return Math.max(1, Math.round((km / speed) * 60));
}

function buildGoogleMapsDirectionsUrl(
  cafe: { lat: number; lng: number },
  origin: Origin | null,
  mode: TravelMode,
): string {
  const params = new URLSearchParams({
    api: "1",
    destination: `${cafe.lat},${cafe.lng}`,
    travelmode: mode === "walking" ? "walking" : "driving",
  });
  if (origin) {
    params.set("origin", `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export default function DirectionsPanel({
  cafe,
  initialOrigin = null,
  prioritizeMap = false,
  mapClassName,
}: DirectionsPanelProps) {
  const [manualMode, setManualMode] = useState<TravelMode | null>(null);
  const [manualOrigin, setManualOrigin] = useState<Origin | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [routeState, setRouteState] = useState<{
    key: string;
    route: RouteResult | null;
    error: string | null;
  } | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null);
  const requestIdRef = useRef(0);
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
  // Beyond 3 km, walking routes exceed ~40 min; default to driving unless user picked a mode.
  const mode: TravelMode =
    manualMode ??
    (origin && distanceKm(origin, cafe) > 3 ? "driving" : "walking");
  const routeKey = origin
    ? `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}->${cafe.lat.toFixed(5)},${cafe.lng.toFixed(5)}:${mode}`
    : null;

  const start = useCallback(() => {
    const geoId = ++geoRequestIdRef.current;

    if (!("geolocation" in navigator)) {
      setLocating(false);
      setGeoError("Geolocation isn't available in this browser.");
      return;
    }

    setLocating(true);
    setGeoError(null);
    setRouteState(null);
    setManualOrigin(null);
    setActiveStepIndex(null);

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
          ? "Browser GPS requires HTTPS on mobile. Use Open in Google Maps instead."
          : geoErr.code === geoErr.PERMISSION_DENIED
            ? "Location permission denied. Allow location access and try again."
            : geoErr.code === geoErr.TIMEOUT
              ? "Getting your location timed out. Try again."
              : "We couldn't get your location. Try again or use the commute note below.";

        setGeoError(message);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }, []);

  useEffect(() => {
    const handler = () => start();
    window.addEventListener(START_DIRECTIONS_EVENT, handler);
    return () => window.removeEventListener(START_DIRECTIONS_EVENT, handler);
  }, [start]);

  useEffect(() => {
    if (!origin || !routeKey) return;

    const requestId = ++requestIdRef.current;
    const targetKey = routeKey;
    const controller = new AbortController();

    const params = new URLSearchParams({
      from: `${origin.lat},${origin.lng}`,
      to: `${cafe.lat},${cafe.lng}`,
      mode,
    });

    fetch(`/api/directions?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as
            | { error?: string }
            | null;
          throw new RouteRequestError(
            body?.error ?? "Could not load directions.",
          );
        }

        return (await response.json()) as RouteResult;
      })
      .then((data) => {
        if (requestId !== requestIdRef.current) return;

        setActiveStepIndex(null);
        setRouteState({ key: targetKey, route: data, error: null });
        trackAnalyticsEvent({
          eventType: "directions_request",
          cafeName: cafe.name,
          lat: cafe.lat,
          lng: cafe.lng,
        });
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }

        setRouteState({
          key: targetKey,
          route: null,
          error:
            requestError instanceof RouteRequestError
              ? requestError.message
              : "Could not reach the route service. Check your connection and try again.",
        });
      });

    return () => controller.abort();
  }, [origin, routeKey, mode, cafe.lat, cafe.lng, cafe.name]);

  function changeMode(next: TravelMode) {
    if (next === mode) return;

    setManualMode(next);
    setActiveStepIndex(null);
  }

  const route = routeKey && routeState?.key === routeKey ? routeState.route : null;
  const routeError =
    routeKey && routeState?.key === routeKey ? routeState.error : null;
  const error = geoError ?? routeError;
  const status: Status = locating
    ? "locating"
    : geoError
      ? "error"
      : !routeKey
        ? "idle"
        : route
          ? "ready"
          : routeError
            ? "error"
            : "routing";

  const straightLineKm = origin ? distanceKm(origin, cafe) : null;
  const straightLineMinutes =
    straightLineKm !== null ? estimateMinutes(straightLineKm, mode) : null;
  const showMap = origin !== null;

  const mapSection = showMap ? (
    <>
      <div className="mt-3 overflow-hidden rounded-xl border border-espresso/10 bg-[#e9e3d8]">
        <RouteMap
          cafe={cafe}
          origin={origin}
          geometry={status === "ready" ? (route?.geometry ?? null) : null}
          mode={mode}
          steps={status === "ready" ? (route?.steps ?? []) : []}
          activeStepIndex={activeStepIndex}
          onSelectStep={setActiveStepIndex}
          className={mapClassName}
        />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-espresso/50">
        <span>
          {route ? `Routing by ${route.provider} · ` : ""}
          <a
            href="https://openfreemap.org"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-espresso hover:underline"
          >
            OpenFreeMap
          </a>{" "}
          ·{" "}
          <a
            href="https://www.openmaptiles.org"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-espresso hover:underline"
          >
            © OpenMapTiles
          </a>{" "}
          ·{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-espresso hover:underline"
          >
            © OpenStreetMap contributors
          </a>
        </span>
        {origin && (
          <button
            type="button"
            onClick={start}
            className="inline-flex items-center gap-1 font-semibold text-espresso/65 transition hover:text-espresso"
          >
            <RefreshCw className="size-3" />
            Update location
          </button>
        )}
      </div>
    </>
  ) : null;

  const googleMapsUrl = buildGoogleMapsDirectionsUrl(cafe, origin, mode);

  const googleMapsLink = (
    <a
      href={googleMapsUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso/80 transition hover:border-espresso/30 hover:bg-stone-50 hover:text-espresso"
    >
      <span>Open in Google Maps instead</span>
      <ExternalLink className="size-3.5 text-espresso/55" aria-hidden="true" />
    </a>
  );

  const modeToggle = (
    <div
      className="inline-flex rounded-lg border border-espresso/15 bg-stone-50 p-0.5"
      role="group"
      aria-label="Travel mode"
    >
      <ModeButton
        active={mode === "walking"}
        onClick={() => changeMode("walking")}
      >
        <Footprints className="size-3.5" />
        Walk
      </ModeButton>
      <ModeButton
        active={mode === "driving"}
        onClick={() => changeMode("driving")}
      >
        <Car className="size-3.5" />
        Drive
      </ModeButton>
    </div>
  );

  const headerControls = (
    <div className="flex flex-wrap items-center gap-2">
      {googleMapsLink}
      {modeToggle}
    </div>
  );

  if (prioritizeMap) {
    return (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            {status === "ready" && route ? (
              <div>
                <p className="text-xs font-semibold text-caramel-ink">
                  {mode === "walking" ? "Walking route" : "Driving route"}
                </p>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <span className="font-display text-3xl font-bold tracking-tight tabular-nums text-espresso">
                    {formatDuration(route.durationSeconds)}
                  </span>
                  <span className="font-mono text-xs font-medium text-espresso/65">
                    {formatDistance(route.distanceMeters / 1000)}
                  </span>
                  <span className="font-mono text-xs text-espresso/55">
                    {route.steps.length}{" "}
                    {route.steps.length === 1 ? "step" : "steps"}
                  </span>
                </div>
              </div>
            ) : status === "routing" || status === "locating" ? (
              <div className="flex items-center gap-2.5" role="status" aria-live="polite">
                <Loader2 className="size-4 shrink-0 animate-spin text-caramel" />
                <div>
                  <p className="font-display text-lg font-semibold text-espresso">
                    {status === "locating"
                      ? "Getting your location…"
                      : `Calculating ${mode} route…`}
                  </p>
                  {straightLineKm !== null && (
                    <p className="text-xs text-espresso/60">
                      About {formatDistance(straightLineKm)} straight line
                    </p>
                  )}
                </div>
              </div>
            ) : status === "error" ? (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-700">
                  Straight-line fallback
                </p>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  {straightLineKm !== null && straightLineMinutes !== null ? (
                    <span className="font-display text-2xl font-bold tracking-tight tabular-nums text-espresso">
                      ~{straightLineMinutes} min ·{" "}
                      {formatDistance(straightLineKm)}
                    </span>
                  ) : (
                    <span className="font-display text-lg font-semibold text-espresso">
                      Directions unavailable
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={start}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2 hover:text-espresso"
                  >
                    <RefreshCw className="size-3" />
                    Retry
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="font-display text-xl font-semibold text-espresso">
                  Route to {cafe.name}
                </p>
                <p className="text-xs text-espresso/60">
                  Use your location for walking or driving steps.
                </p>
              </div>
            )}
          </div>

          {headerControls}
        </div>

        {status === "idle" && (
          <div className="mt-3 rounded-xl border border-dashed border-espresso/20 bg-stone-50/60 p-4">
            <button
              type="button"
              onClick={start}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-espresso px-4 text-sm font-semibold text-cream transition hover:bg-espresso/90"
            >
              <LocateFixed className="size-4" />
              Use my location
            </button>
          </div>
        )}

        {mapSection}

        {status === "error" && error && (
          <p
            className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
            role="alert"
          >
            <AlertCircle className="size-4 shrink-0 text-amber-700" />
            {error}
          </p>
        )}

        {status === "ready" && route && route.steps.length > 0 && (
          <div className="mt-4 border-t border-espresso/10 pt-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-espresso">
                Step-by-step directions
              </h3>
              <span className="font-mono text-[11px] font-medium text-espresso/55">
                {route.steps.length}{" "}
                {route.steps.length === 1 ? "step" : "steps"}
              </span>
            </div>
            <StepList
              key={`${mode}-${route.steps.length}`}
              steps={route.steps}
              activeStepIndex={activeStepIndex}
              onSelectStep={setActiveStepIndex}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">In-app route</p>
          <p className="mt-0.5 text-[11px] text-espresso/60">
            Walking and driving directions from OpenStreetMap, or open in Google
            Maps.
          </p>
        </div>
        {headerControls}
      </div>

      {status === "idle" && (
        <div className="mt-3 rounded-xl border border-dashed border-espresso/20 bg-stone-50/60 p-4">
          <div className="flex gap-3">
            <Navigation className="mt-0.5 size-5 shrink-0 text-caramel" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                See the route inside KapeWhere
              </p>
              <p className="mt-1 text-xs leading-5 text-espresso/65">
                Use your location for walking or driving directions right here,
                or open Google Maps instead.
              </p>
              <button
                type="button"
                onClick={start}
                className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg bg-espresso px-4 text-sm font-semibold text-cream transition hover:bg-espresso/90"
              >
                <LocateFixed className="size-4" />
                Use my location
              </button>
              <p className="mt-2 text-[10px] leading-4 text-espresso/45">
                Your coordinates are only sent to the routing service for this
                route.
              </p>
            </div>
          </div>
        </div>
      )}

      {status === "locating" && (
        <div
          className="mt-3 flex items-center gap-3 rounded-xl border border-espresso/10 bg-white p-4"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="size-5 shrink-0 animate-spin text-caramel" />
          <div>
            <p className="text-sm font-semibold">Getting your location…</p>
            <p className="text-xs text-espresso/60">
              Allow location access when your browser asks.
            </p>
          </div>
        </div>
      )}

      {status === "error" && (
        <div
          className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4"
          role="alert"
        >
          <div className="flex gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-700" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-950">
                Directions unavailable
              </p>
              <p className="mt-1 text-xs leading-5 text-amber-900/80">
                {error}
              </p>
              <button
                type="button"
                onClick={start}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
              >
                <RefreshCw className="size-3.5" />
                Try again
              </button>
            </div>
          </div>
        </div>
      )}

      {status === "routing" && (
        <div
          className="mt-3 flex items-center gap-2 rounded-xl border border-espresso/10 bg-white px-4 py-3"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="size-4 animate-spin text-caramel" />
          <p className="text-xs font-medium text-espresso/70">
            Finding the best {mode === "walking" ? "walking" : "driving"} route…
          </p>
        </div>
      )}

      {status === "ready" && route && (
        <div className="mt-3 rounded-xl border border-espresso/10 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-caramel">
                {mode === "walking" ? "Walking route" : "Driving route"}
              </p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums">
                {formatDuration(route.durationSeconds)}
              </p>
              <p className="mt-0.5 text-xs text-espresso/60">
                {formatDistance(route.distanceMeters / 1000)} ·{" "}
                {route.steps.length}{" "}
                {route.steps.length === 1 ? "step" : "steps"}
              </p>
            </div>
            <button
              type="button"
              onClick={start}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/15 px-3 text-xs font-semibold text-espresso/70 transition hover:border-espresso/30 hover:text-espresso"
            >
              <RefreshCw className="size-3.5" />
              Update location
            </button>
          </div>
        </div>
      )}

      {mapSection}

      {status === "ready" && route && route.steps.length > 0 && (
        <div className="mt-3 rounded-xl border border-espresso/10 bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Step by step</h3>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-espresso/45">
              {mode === "walking" ? "Walk" : "Drive"}
            </span>
          </div>
          <StepList
            key={`card-${mode}-${route.steps.length}`}
            steps={route.steps}
            activeStepIndex={activeStepIndex}
            onSelectStep={setActiveStepIndex}
          />
        </div>
      )}

      {status === "error" &&
        origin &&
        straightLineKm !== null &&
        straightLineMinutes !== null && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-semibold text-amber-950">
              Straight-line estimate
            </p>
            <p className="mt-1 text-xs leading-5 text-amber-900/80">
              About {formatDistance(straightLineKm)} away, roughly{" "}
              {straightLineMinutes} min{" "}
              {mode === "walking" ? "walk" : "drive"}. The route service is
              unavailable, so use the commute note below.
            </p>
          </div>
        )}

      {cafe.commuteNote && (
        <div className="mt-3 flex gap-3 rounded-xl bg-[#eef3ea] p-4">
          <Navigation className="mt-0.5 size-5 shrink-0 text-emerald-700" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-emerald-900">
              Commute note
            </p>
            <p className="mt-1 text-sm leading-6 text-espresso/75">
              {cafe.commuteNote}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

const INITIAL_VISIBLE_STEPS = 4;

function StepList({
  steps,
  activeStepIndex,
  onSelectStep,
}: {
  steps: RouteResult["steps"];
  activeStepIndex: number | null;
  onSelectStep: (index: number | null) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasMore = steps.length > INITIAL_VISIBLE_STEPS;
  const isShowingAll =
    expanded ||
    !hasMore ||
    (activeStepIndex !== null && activeStepIndex >= INITIAL_VISIBLE_STEPS);
  const visibleSteps = isShowingAll
    ? steps
    : steps.slice(0, INITIAL_VISIBLE_STEPS);

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-espresso/12 bg-stone-50/50">
      <ol className="divide-y divide-espresso/8">
        {visibleSteps.map((step, index) => {
          const selected = activeStepIndex === index;
          return (
            <li key={`${index}-${step.instruction}`}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectStep(selected ? null : index)}
                className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition touch-manipulation ${
                  selected ? "bg-amber-50/90" : "hover:bg-white/80"
                }`}
              >
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] font-semibold transition ${
                    selected ? "bg-caramel text-cream" : "bg-espresso text-cream"
                  }`}
                >
                  {index + 1}
                </span>
                <p className="min-w-0 flex-1 text-sm leading-5 text-espresso/85">
                  {step.instruction}
                </p>
                {step.distanceMeters > 0 && (
                  <span className="shrink-0 font-mono text-[11px] font-medium tabular-nums text-espresso/55">
                    {formatDistance(step.distanceMeters / 1000)}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded((cur) => !cur)}
          aria-expanded={isShowingAll}
          className="flex h-10 w-full items-center justify-center gap-1.5 border-t border-espresso/10 bg-white/80 px-3 text-xs font-semibold text-caramel-ink transition hover:bg-white hover:text-espresso touch-manipulation"
        >
          {isShowingAll ? (
            <>
              <ChevronUp className="size-3.5" aria-hidden="true" />
              Show first {INITIAL_VISIBLE_STEPS} steps
            </>
          ) : (
            <>
              <ChevronDown className="size-3.5" aria-hidden="true" />
              Show all {steps.length} steps ({steps.length - INITIAL_VISIBLE_STEPS}{" "}
              more)
            </>
          )}
        </button>
      )}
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
      className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition sm:h-8 ${
        active
          ? "bg-espresso text-cream shadow-sm"
          : "text-espresso/60 hover:text-espresso"
      }`}
    >
      {children}
    </button>
  );
}
