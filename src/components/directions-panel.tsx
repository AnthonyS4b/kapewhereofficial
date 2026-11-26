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
  Footprints,
  Loader2,
  LocateFixed,
  Navigation,
  RefreshCw,
} from "lucide-react";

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

export default function DirectionsPanel({ cafe }: DirectionsPanelProps) {
  const [mode, setMode] = useState<TravelMode>("walking");
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const start = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setError("Geolocation isn't available in this browser.");
      setStatus("error");
      return;
    }

    setStatus("locating");
    setError(null);
    setRoute(null);
    setOrigin(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setStatus("routing");
      },
      (geoError) => {
        const message =
          geoError.code === geoError.PERMISSION_DENIED
            ? "Location permission denied. Allow location access and try again."
            : geoError.code === geoError.TIMEOUT
              ? "Getting your location timed out. Try again."
              : "We couldn't get your location. Try again or use the commute note below.";

        setError(message);
        setStatus("error");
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
    if (!origin) return;

    const requestId = ++requestIdRef.current;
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

        setRoute(data);
        setStatus("ready");
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }

        setError(
          requestError instanceof RouteRequestError
            ? requestError.message
            : "Could not reach the route service. Check your connection and try again.",
        );
        setStatus("error");
      });

    return () => controller.abort();
  }, [origin, mode, cafe.lat, cafe.lng]);

  function changeMode(next: TravelMode) {
    if (next === mode) return;

    setMode(next);
    setRoute(null);
    setError(null);
    if (origin) setStatus("routing");
  }

  const straightLineKm = origin ? distanceKm(origin, cafe) : null;
  const straightLineMinutes =
    straightLineKm !== null ? estimateMinutes(straightLineKm, mode) : null;
  const showMap = origin !== null;

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">In-app route</p>
          <p className="mt-0.5 text-[11px] text-espresso/60">
            Walking and driving directions from OpenStreetMap. No Google Maps
            redirect.
          </p>
        </div>
        <div
          className="inline-flex rounded-lg border border-espresso/15 bg-white p-0.5"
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
                Use your location for walking or driving directions. We
                won&apos;t open Google Maps.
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
              <p className="mt-1 font-display text-3xl font-semibold">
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

      {showMap && (
        <>
          <div className="mt-3 overflow-hidden rounded-xl border border-espresso/10 bg-[#e9e3d8]">
            <RouteMap
              cafe={cafe}
              origin={origin}
              geometry={status === "ready" ? (route?.geometry ?? null) : null}
              mode={mode}
            />
          </div>
          <p className="mt-1 text-[10px] text-espresso/45">
            {route ? `Routing by ${route.provider} · ` : ""}
            Map data © OpenStreetMap contributors
          </p>
        </>
      )}

      {status === "ready" && route && route.steps.length > 0 && (
        <div className="mt-3 rounded-xl border border-espresso/10 bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Step by step</h3>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-espresso/45">
              {mode === "walking" ? "Walk" : "Drive"}
            </span>
          </div>
          <ol className="mt-3 space-y-2">
            {route.steps.map((step, index) => (
              <li
                key={`${index}-${step.instruction}`}
                className="flex gap-3 rounded-lg bg-stone-50 px-3 py-2"
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-espresso text-[11px] font-bold text-cream">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-sm leading-5 text-espresso/80">
                    {step.instruction}
                  </p>
                  {step.distanceMeters > 0 && (
                    <p className="mt-0.5 text-[11px] text-espresso/50">
                      {formatDistance(step.distanceMeters / 1000)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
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
      className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
        active
          ? "bg-espresso text-cream shadow-sm"
          : "text-espresso/60 hover:text-espresso"
      }`}
    >
      {children}
    </button>
  );
}
