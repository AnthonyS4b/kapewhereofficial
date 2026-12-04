"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Banknote,
  Car,
  Clock,
  Coffee,
  Compass,
  Footprints,
  Home,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Plug,
  User,
  Volume2,
  Wifi,
} from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import { WorkScoreBadge } from "@/components/work-score";
import { STARTER_AREAS, type AreaPreset } from "@/lib/areas";
import {
  distanceKm,
  estimateStay,
  formatDistance,
  getWorkScore,
  hoursLabel,
  isOpenNow,
  noiseLabel,
  outletLabel,
  priceBandLabel,
} from "@/lib/cafes";
import {
  buildExploreFocusUrl,
  buildSuggestUrlFromNearby,
  getOsmOpenStatus,
  getOsmSchedule,
  rememberFocusedNearbyCafe,
  type NearbyCafe,
} from "@/lib/nearby";
import type { RouteResult, TravelMode } from "@/lib/routing";
import type { Cafe } from "@/lib/types";

const CafeMap = dynamic(() => import("@/components/cafe-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center bg-[#e9e3d8] text-xs font-medium text-espresso/60">
      Loading live map…
    </div>
  ),
});

const RouteMap = dynamic(() => import("@/components/route-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center bg-[#e9e3d8] text-xs font-medium text-espresso/60">
      Loading route map…
    </div>
  ),
});

type PreviewTab = "map" | "route" | "specs";

interface Coordinates {
  lat: number;
  lng: number;
}

function formatDuration(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

function isSameSpot(curated: Cafe, nearby: NearbyCafe): boolean {
  const km = distanceKm(curated, nearby);
  if (km < 0.04) return true;
  if (km < 0.12) {
    const a = curated.name.trim().toLowerCase();
    const b = nearby.name.trim().toLowerCase();
    return a === b || a.includes(b) || b.includes(a);
  }
  return false;
}

export default function LandingProductPreview({
  cafes,
  variant = "card",
}: {
  cafes: Cafe[];
  variant?: "card" | "phone";
}) {
  const isPhone = variant === "phone";
  const [tab, setTab] = useState<PreviewTab>("map");
  const [travelMode, setTravelMode] = useState<TravelMode>("walking");
  const [now, setNow] = useState<Date | null>(null);

  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [activeCenter, setActiveCenter] = useState<Coordinates | null>(null);
  const [areaLabel, setAreaLabel] = useState<string | null>(null);
  const [locating, setLocating] = useState(true);
  const [geoDenied, setGeoDenied] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const [nearbyState, setNearbyState] = useState<{
    key: string;
    cafes: NearbyCafe[];
    error: string | null;
  } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [routeState, setRouteState] = useState<{
    key: string;
    route: RouteResult | null;
    error: string | null;
  } | null>(null);

  const gpsRequestIdRef = useRef(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const requestGps = useCallback((showErrorNotice = false) => {
    const requestId = ++gpsRequestIdRef.current;

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocating(false);
      setGeoDenied(true);
      if (showErrorNotice) {
        setGeoNotice("GPS isn't available in this browser. Pick a district or drag the map.");
      }
      return;
    }

    setLocating(true);
    setGeoDenied(false);
    setGeoNotice(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (requestId !== gpsRequestIdRef.current) return;
        const pos = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserCoords(pos);
        setActiveCenter(pos);
        setAreaLabel(null);
        setSelectedId(null);
        setLocating(false);
        setGeoDenied(false);
        setGeoNotice(null);
      },
      (err) => {
        if (requestId !== gpsRequestIdRef.current) return;
        setLocating(false);
        setGeoDenied(true);
        if (showErrorNotice) {
          const insecureContext =
            typeof window !== "undefined" && !window.isSecureContext;
          setGeoNotice(
            insecureContext
              ? "GPS requires HTTPS on mobile browsers. Drag the map or pick a district instead."
              : err.code === err.PERMISSION_DENIED
                ? "Location access is blocked. Allow location in browser settings or drag the map."
                : "Couldn't get your GPS right now. Try again or drag the map.",
          );
        }
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 60_000 },
    );
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      requestGps(false);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      gpsRequestIdRef.current += 1;
    };
  }, [requestGps]);

  const selectPreset = useCallback((preset: AreaPreset) => {
    gpsRequestIdRef.current += 1;
    setLocating(false);
    setActiveCenter({ lat: preset.lat, lng: preset.lng });
    setAreaLabel(preset.name);
    setSelectedId(null);
    setGeoDenied(false);
    setGeoNotice(null);
  }, []);

  const handleSearchArea = useCallback((center: Coordinates) => {
    gpsRequestIdRef.current += 1;
    setLocating(false);
    setActiveCenter(center);
    setAreaLabel(null);
    setSelectedId(null);
    setGeoNotice(null);
  }, []);

  // Reverse-geocode live GPS or dragged map center into a real city/province label (e.g. Dasmariñas · Cavite).
  useEffect(() => {
    if (!activeCenter || areaLabel || locating) return;

    const controller = new AbortController();
    const { lat, lng } = activeCenter;

    async function resolveAreaName() {
      try {
        const res = await fetch(
          `/api/geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const json = (await res.json()) as { label?: string };
        if (!controller.signal.aborted && json.label) {
          setAreaLabel(json.label);
        }
      } catch {
        // Keep fallback label when reverse geocode is unreachable.
      }
    }

    void resolveAreaName();
    return () => controller.abort();
  }, [activeCenter, areaLabel, locating]);

  const centerKey = activeCenter
    ? `${activeCenter.lat.toFixed(4)}:${activeCenter.lng.toFixed(4)}`
    : null;

  // Load real nearby OpenStreetMap cafes around the user's actual location.
  useEffect(() => {
    if (!activeCenter || !centerKey) return;

    const controller = new AbortController();
    const targetKey = centerKey;
    const { lat, lng } = activeCenter;

    async function fetchNearby() {
      try {
        const res = await fetch(
          `/api/nearby-cafes?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&radiusKm=5`,
          { signal: controller.signal },
        );
        const json = (await res.json()) as {
          cafes?: NearbyCafe[];
          error?: string;
        };
        if (controller.signal.aborted) return;

        if (!res.ok) {
          setNearbyState({
            key: targetKey,
            cafes: [],
            error: json.error ?? "Could not load nearby cafes.",
          });
          return;
        }

        setNearbyState({
          key: targetKey,
          cafes: json.cafes ?? [],
          error: null,
        });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setNearbyState({
          key: targetKey,
          cafes: [],
          error: "Could not load nearby cafes.",
        });
      }
    }

    void fetchNearby();
    return () => controller.abort();
  }, [activeCenter, centerKey]);

  const distanceOrigin = userCoords ?? activeCenter;

  // Only include curated cafes that are actually near the active area so distant sample pins never pull the map away.
  const localCurated = useMemo(() => {
    if (!activeCenter) return [];
    return cafes
      .filter((cafe) => distanceKm(activeCenter, cafe) <= 5)
      .sort(
        (a, b) =>
          distanceKm(distanceOrigin ?? activeCenter, a) -
          distanceKm(distanceOrigin ?? activeCenter, b),
      );
  }, [activeCenter, cafes, distanceOrigin]);

  const localNearby = useMemo(() => {
    if (!activeCenter || !centerKey || nearbyState?.key !== centerKey) {
      return [];
    }
    const origin = distanceOrigin ?? activeCenter;
    return nearbyState.cafes
      .filter((osm) => !localCurated.some((cur) => isSameSpot(cur, osm)))
      .sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b))
      .slice(0, 18);
  }, [activeCenter, centerKey, distanceOrigin, localCurated, nearbyState]);

  const nearbyLoading = Boolean(centerKey && nearbyState?.key !== centerKey);

  // Pick the user-clicked pin or default automatically to the closest real cafe around them.
  const selectedSpot = useMemo<
    | { kind: "curated"; cafe: Cafe }
    | { kind: "osm"; cafe: NearbyCafe }
    | null
  >(() => {
    if (selectedId) {
      const matchCurated = localCurated.find((c) => c.id === selectedId);
      if (matchCurated) return { kind: "curated", cafe: matchCurated };
      const matchOsm = localNearby.find((c) => c.id === selectedId);
      if (matchOsm) return { kind: "osm", cafe: matchOsm };
    }

    if (localCurated[0] && localNearby[0] && distanceOrigin) {
      return distanceKm(distanceOrigin, localCurated[0]) <=
        distanceKm(distanceOrigin, localNearby[0])
        ? { kind: "curated", cafe: localCurated[0] }
        : { kind: "osm", cafe: localNearby[0] };
    }
    if (localCurated[0]) return { kind: "curated", cafe: localCurated[0] };
    if (localNearby[0]) return { kind: "osm", cafe: localNearby[0] };
    return null;
  }, [distanceOrigin, localCurated, localNearby, selectedId]);

  const activePinId = selectedSpot?.cafe.id ?? null;

  // Fetch real Valhalla / OSRM directions when viewing the Routes tab.
  const routeOrigin = userCoords ?? activeCenter;
  const routeKey =
    tab === "route" && routeOrigin && selectedSpot
      ? `${routeOrigin.lat.toFixed(4)},${routeOrigin.lng.toFixed(4)}->${selectedSpot.cafe.lat.toFixed(4)},${selectedSpot.cafe.lng.toFixed(4)}:${travelMode}`
      : null;

  useEffect(() => {
    if (!routeKey || !routeOrigin || !selectedSpot) return;

    const controller = new AbortController();
    const targetKey = routeKey;
    const fromParam = `${routeOrigin.lat},${routeOrigin.lng}`;
    const toParam = `${selectedSpot.cafe.lat},${selectedSpot.cafe.lng}`;

    async function loadRoute() {
      try {
        const res = await fetch(
          `/api/directions?from=${encodeURIComponent(fromParam)}&to=${encodeURIComponent(toParam)}&mode=${travelMode}`,
          { signal: controller.signal },
        );
        const json = (await res.json()) as RouteResult & { error?: string };
        if (controller.signal.aborted) return;

        if (!res.ok) {
          setRouteState({
            key: targetKey,
            route: null,
            error: json.error ?? "Route preview unavailable right now.",
          });
          return;
        }

        setRouteState({
          key: targetKey,
          route: json,
          error: null,
        });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setRouteState({
          key: targetKey,
          route: null,
          error: "Route preview unavailable right now.",
        });
      }
    }

    void loadRoute();
    return () => controller.abort();
  }, [routeKey, routeOrigin, selectedSpot, travelMode]);

  const activeRoute =
    routeKey && routeState?.key === routeKey ? routeState.route : null;
  const routeLoading = Boolean(routeKey && routeState?.key !== routeKey);

  const displayAreaName =
    areaLabel ||
    (localNearby[0]?.city ? localNearby[0].city : null) ||
    (locating
      ? "Locating you…"
      : activeCenter
        ? "Near your location"
        : "Pick your area");

  const isUsingGps = Boolean(
    userCoords &&
    activeCenter &&
    distanceKm(userCoords, activeCenter) < 0.35,
  );

  const fullExplorerHref = useMemo(() => {
    if (selectedSpot?.kind === "curated") {
      return `/cafes/${selectedSpot.cafe.slug}`;
    }
    if (selectedSpot?.kind === "osm") {
      return buildExploreFocusUrl(
        selectedSpot.cafe,
        areaLabel || selectedSpot.cafe.city || selectedSpot.cafe.name,
      );
    }
    if (isUsingGps) return "/explore?locate=1";
    if (activeCenter) {
      const params = new URLSearchParams({
        lat: activeCenter.lat.toFixed(5),
        lng: activeCenter.lng.toFixed(5),
        ...(areaLabel ? { label: areaLabel } : {}),
      });
      return `/explore?${params.toString()}`;
    }
    return "/explore";
  }, [activeCenter, areaLabel, isUsingGps, selectedSpot]);

  const totalSpots = localCurated.length + localNearby.length;
  const spotDistance =
    selectedSpot && distanceOrigin
      ? formatDistance(distanceKm(distanceOrigin, selectedSpot.cafe))
      : null;

  return (
    <div
      className={
        isPhone
          ? "flex h-full w-full min-w-0 flex-col overflow-hidden bg-[#faf7f2]"
          : "w-full max-w-full min-w-0 overflow-hidden rounded-xl border border-espresso/18 bg-white shadow-[0_12px_28px_-14px_rgba(35,26,18,0.18)] sm:shadow-[6px_6px_0_0_rgba(35,26,18,0.08)]"
      }
    >
      {/* Unified Official App Header + Live Location + Tabs */}
      {isPhone ? (
        <div className="shrink-0 space-y-1.5 border-b border-espresso/12 bg-[#f5efe6] px-2.5 pb-1.5 pt-1">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <Link href="/" aria-label="KapeWhere home" className="shrink-0">
                <BrandLogo variant="mark" className="h-4 w-auto" />
              </Link>
              <button
                type="button"
                onClick={() => requestGps(true)}
                title="Use my current GPS location"
                className="inline-flex h-5 min-w-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 text-[9.5px] font-semibold text-emerald-900 transition hover:border-emerald-300"
              >
                {locating ? (
                  <Loader2 className="size-2.5 shrink-0 animate-spin text-emerald-700" />
                ) : (
                  <span
                    className={`size-1.5 shrink-0 rounded-full ${isUsingGps ? "bg-emerald-600" : "bg-caramel"
                      }`}
                  />
                )}
                <span className="truncate font-mono">{displayAreaName}</span>
              </button>
            </div>
            <Link
              href="/explore"
              className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-md bg-espresso px-2 text-[9.5px] font-semibold text-cream transition hover:bg-espresso/90"
            >
              Map
              <ArrowUpRight className="size-2.5" aria-hidden="true" />
            </Link>
          </div>

          <div
            role="tablist"
            aria-label="KapeWhere live preview"
            className="grid w-full grid-cols-3 rounded-lg border border-espresso/10 bg-stone-100/90 p-0.5"
          >
            {(
              [
                { id: "map", label: "Live map" },
                { id: "route", label: "Routes" },
                { id: "specs", label: "Specs" },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`rounded-md px-1 py-0.5 text-[10px] font-semibold transition ${active
                      ? "bg-white text-espresso shadow-2xs"
                      : "text-espresso/60 hover:text-espresso"
                    }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 border-b border-espresso/12 bg-[#f5efe6] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() => requestGps(true)}
              title="Use my current GPS location"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-900 transition hover:border-emerald-300 hover:bg-emerald-100/70 sm:h-auto sm:py-0.5"
            >
              {locating ? (
                <Loader2 className="size-3 animate-spin text-emerald-700" />
              ) : (
                <span
                  className={`size-1.5 rounded-full ${isUsingGps ? "bg-emerald-600" : "bg-caramel"
                    }`}
                />
              )}
              <span>{isUsingGps ? "Live GPS" : "Live map"}</span>
            </button>

            <span className="min-w-0 truncate font-mono text-[11px] font-medium text-espresso/70">
              {displayAreaName}
            </span>

            {!locating && !isUsingGps && (
              <button
                type="button"
                onClick={() => requestGps(true)}
                aria-label="Center on my GPS location"
                title="Center on my GPS location"
                className="grid size-8 shrink-0 place-items-center rounded-full border border-espresso/12 bg-white text-caramel transition hover:border-espresso/30 hover:text-espresso sm:size-6"
              >
                <LocateFixed className="size-3.5 sm:size-3" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="KapeWhere live preview"
            className="grid w-full grid-cols-3 rounded-xl border border-espresso/10 bg-stone-100/90 p-0.5 sm:inline-flex sm:w-auto"
          >
            {(
              [
                { id: "map", label: "Live map" },
                { id: "route", label: "Routes" },
                { id: "specs", label: "Specs" },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`rounded-lg px-2.5 py-2 text-[11px] font-semibold transition sm:py-1 ${active
                      ? "bg-white text-espresso shadow-2xs"
                      : "text-espresso/60 hover:text-espresso"
                    }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Scrollable Main App Body */}
      <div
        className={
          isPhone ? "no-scrollbar min-h-0 flex-1 overflow-y-auto bg-white" : ""
        }
      >

      {geoNotice && activeCenter && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 border-b border-amber-200/80 bg-amber-50 px-3.5 py-2 text-[11px] text-amber-950 sm:px-4"
        >
          <span>{geoNotice}</span>
          <button
            type="button"
            onClick={() => setGeoNotice(null)}
            className="shrink-0 font-semibold text-amber-900 underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Prompt when browser GPS is off and no area has been chosen yet */}
      {!activeCenter && !locating ? (
        <div className="p-5 sm:p-6">
          <div className="rounded-2xl border border-espresso/10 bg-cream/70 p-5 text-center">
            <h3 className="font-display text-lg font-bold text-espresso">
              {geoDenied
                ? "Location access is turned off"
                : "See cafes around your street"}
            </h3>
            <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-espresso/65">
              Allow GPS to preview real coffee shops near you, or pick a
              neighborhood below to test the live map.
            </p>
            <button
              type="button"
              onClick={() => requestGps(true)}
              className="mt-3.5 inline-flex h-10 items-center gap-1.5 rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 sm:h-9"
            >
              <LocateFixed className="size-3.5 text-amber-300" />
              Use my current location
            </button>

            <div className="mt-4 flex flex-wrap justify-center gap-1.5 border-t border-espresso/10 pt-3.5">
              {STARTER_AREAS.map((hub) => (
                <button
                  key={hub.name}
                  type="button"
                  onClick={() => selectPreset(hub)}
                  className="inline-flex items-center rounded-full border border-espresso/12 bg-white px-2.5 py-1 text-[11px] font-medium text-espresso/75 transition hover:border-caramel/40 hover:text-espresso"
                >
                  {hub.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : tab === "map" ? (
        <div role="tabpanel" aria-label="Live map preview">
          <div
            className={`relative overflow-hidden bg-[#e9e3d8] ${
              isPhone ? "h-[168px]" : "h-64 sm:h-72"
            }`}
          >
            {activeCenter ? (
              <CafeMap
                cafes={localCurated}
                nearbyCafes={localNearby}
                selectedId={activePinId}
                onSelect={(id) => setSelectedId(id)}
                userLocation={userCoords}
                searchCenter={activeCenter}
                onSearchArea={handleSearchArea}
                onRequestDirections={(id) => {
                  setSelectedId(id);
                  setTab("route");
                }}
              />
            ) : (
              <div className="grid h-full place-items-center text-xs font-medium text-espresso/65">
                <div className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin text-caramel" />
                  Detecting your location…
                </div>
              </div>
            )}

            {/* Bottom Legend Overlay */}
            {isPhone ? (
              <div className="pointer-events-none absolute bottom-2 left-2 z-10 inline-flex items-center gap-1.5 rounded-full border border-espresso/12 bg-white/95 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-espresso/80 shadow-xs backdrop-blur-sm">
                <span className="size-1.5 rounded-full bg-caramel" />
                {nearbyLoading
                  ? "Scanning…"
                  : `${totalSpots} ${totalSpots === 1 ? "spot" : "spots"}`}
              </div>
            ) : (
              <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2 rounded-xl border border-espresso/10 bg-white/92 px-3 py-1.5 text-[11px] shadow-sm backdrop-blur">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-espresso/75">
                  {localCurated.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="inline-block size-2.5 rounded-full bg-espresso" />
                      Work-rated
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span className="inline-block size-2.5 rounded-full border border-stone-500 bg-cream" />
                    OpenStreetMap
                  </span>
                </div>
                <span className="font-mono text-[10px] font-semibold text-espresso/65">
                  {nearbyLoading
                    ? "Scanning nearby…"
                    : `${totalSpots} ${totalSpots === 1 ? "spot" : "spots"} nearby`}
                </span>
              </div>
            )}
          </div>

          {/* Selected Real Cafe Card */}
          <div className={isPhone ? "p-2.5" : "p-4 sm:p-4.5"}>
            {nearbyLoading && !selectedSpot ? (
              <div className="flex items-center gap-2.5 py-6 text-xs font-medium text-espresso/65">
                <Loader2 className="size-4 animate-spin text-caramel" />
                Finding coffee shops around {displayAreaName}…
              </div>
            ) : selectedSpot?.kind === "curated" ? (
              (() => {
                const cafe = selectedSpot.cafe;
                const { score } = getWorkScore(cafe);
                const open = now ? isOpenNow(cafe, now) : null;
                return isPhone ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9.5px] font-semibold ${open === false
                            ? "border-rose-200 bg-rose-50 text-rose-800"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800"
                          }`}
                      >
                        {open === null
                          ? hoursLabel(cafe)
                          : open
                            ? "Open now"
                            : "Closed now"}
                      </span>
                      {spotDistance && (
                        <span className="font-mono text-[9.5px] font-medium text-espresso/60">
                          {spotDistance}
                        </span>
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-sm font-bold leading-tight text-espresso">
                          {cafe.name}
                        </h3>
                        <p className="truncate text-[10px] text-espresso/60">
                          {cafe.address}, {cafe.city}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-emerald-700 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {score.toFixed(1)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[9.5px] font-medium text-espresso/80">
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">
                        {cafe.wifiMbps ? `${cafe.wifiMbps} Mbps` : "No Wi-Fi"}
                      </span>
                      <span className="rounded bg-stone-100 px-1.5 py-0.5">
                        {outletLabel(cafe.outletCoverage)}
                      </span>
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">
                        ~₱{estimateStay(cafe)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-espresso/10 pt-1.5 text-[10px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setTab("route")}
                        className="inline-flex items-center gap-1 text-espresso/80 hover:text-caramel-ink"
                      >
                        <Navigation className="size-3 text-caramel" />
                        Route
                      </button>
                      <Link
                        href={fullExplorerHref}
                        className="inline-flex items-center gap-0.5 text-caramel-ink hover:text-espresso"
                      >
                        Full map
                        <ArrowUpRight className="size-3" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${open === false
                                ? "border-rose-200 bg-rose-50 text-rose-800"
                                : "border-emerald-200 bg-emerald-50 text-emerald-800"
                              }`}
                          >
                            {open === null
                              ? hoursLabel(cafe)
                              : open
                                ? `Open now (${hoursLabel(cafe)})`
                                : `Closed (${hoursLabel(cafe)})`}
                          </span>
                          {spotDistance && (
                            <span className="font-mono text-[11px] text-espresso/60">
                              {spotDistance} away
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 truncate font-display text-lg font-bold text-espresso">
                          {cafe.name}
                        </h3>
                        <p className="truncate text-xs text-espresso/65">
                          {cafe.address}, {cafe.city} ({priceBandLabel(cafe.priceBand)})
                        </p>
                      </div>
                      <WorkScoreBadge score={score} />
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      <div className="rounded-lg border border-espresso/8 bg-stone-50/90 px-2.5 py-1.5">
                        <Wifi className="size-3.5 text-espresso/65" />
                        <p className="mt-0.5 text-[11px] font-medium text-espresso/60">
                          Wi-Fi
                        </p>
                        <p className="font-mono text-[11px] font-semibold text-espresso/90">
                          {cafe.wifiMbps ? `${cafe.wifiMbps} Mbps` : "No Wi-Fi"}
                        </p>
                      </div>
                      <div className="rounded-lg border border-espresso/8 bg-stone-50/90 px-2.5 py-1.5">
                        <Plug className="size-3.5 text-espresso/65" />
                        <p className="mt-0.5 text-[11px] font-medium text-espresso/60">
                          Outlets
                        </p>
                        <p className="truncate text-[11px] font-semibold text-espresso/90">
                          {outletLabel(cafe.outletCoverage)}
                        </p>
                      </div>
                      <div className="col-span-2 rounded-lg border border-espresso/8 bg-stone-50/90 px-2.5 py-1.5 sm:col-span-1">
                        <Volume2 className="size-3.5 text-espresso/65" />
                        <p className="mt-0.5 text-[11px] font-medium text-espresso/60">
                          Noise
                        </p>
                        <p className="truncate text-[11px] font-semibold text-espresso/90">
                          {noiseLabel(cafe.noiseLevel)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-espresso/10 pt-3">
                      <button
                        type="button"
                        onClick={() => setTab("route")}
                        className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-espresso/80 transition hover:text-caramel-ink"
                      >
                        <Navigation className="size-3.5 shrink-0 text-caramel" />
                        <span className="truncate">
                          Route (~₱{estimateStay(cafe)} for 3 hrs)
                        </span>
                      </button>
                      <Link
                        href={fullExplorerHref}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-caramel-ink transition hover:text-espresso"
                      >
                        Open full map
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    </div>
                  </>
                );
              })()
            ) : selectedSpot?.kind === "osm" ? (
              (() => {
                const spot = selectedSpot.cafe;
                const schedule = getOsmSchedule(spot.openingHours, now);
                const status = schedule.status;
                const amenitySummary =
                  spot.wifiTag ||
                  (spot.aircon === true
                    ? "Aircon"
                    : spot.outdoorSeating === true
                      ? "Outdoor seats"
                      : spot.cuisine[0] || "Coffee shop");
                return isPhone ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <OsmStatusBadge status={status} />
                      {spotDistance && (
                        <span className="font-mono text-[9.5px] font-medium text-espresso/60">
                          {spotDistance}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0">
                      <h3 className="truncate font-display text-sm font-bold leading-tight text-espresso">
                        {spot.name}
                      </h3>
                      <p className="truncate text-[10px] text-espresso/60">
                        {spot.address}
                        {spot.city ? `, ${spot.city}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[9.5px] font-medium text-espresso/80">
                      <span className="rounded bg-stone-100 px-1.5 py-0.5">
                        {amenitySummary}
                      </span>
                      {spot.openingHours && (
                        <span className="truncate rounded bg-stone-100 px-1.5 py-0.5">
                          {schedule.todaySummary}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-espresso/10 pt-1.5 text-[10px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setTab("route")}
                        className="inline-flex items-center gap-1 text-espresso/80 hover:text-caramel-ink"
                      >
                        <Navigation className="size-3 text-caramel" />
                        Get route
                      </button>
                      <Link
                        href={fullExplorerHref}
                        onClick={() => rememberFocusedNearbyCafe(spot)}
                        className="inline-flex items-center gap-0.5 text-caramel-ink hover:text-espresso"
                      >
                        Full map
                        <ArrowUpRight className="size-3" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <OsmStatusBadge status={status} />
                          {spotDistance && (
                            <span className="font-mono text-[11px] text-espresso/55">
                              {spotDistance} away
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 truncate font-display text-lg font-bold text-espresso">
                          {spot.name}
                        </h3>
                        <p className="truncate text-xs text-espresso/65">
                          {spot.address}
                          {spot.city ? `, ${spot.city}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md border border-espresso/12 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-espresso/70">
                        OpenStreetMap
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      <div className="rounded-lg border border-espresso/8 bg-stone-50/90 px-2.5 py-1.5">
                        <MapPin className="size-3.5 text-caramel" />
                        <p className="mt-0.5 text-[11px] font-medium text-espresso/60">
                          Distance
                        </p>
                        <p className="font-mono text-[11px] font-semibold text-espresso/90">
                          {spotDistance ?? "Nearby"}
                        </p>
                      </div>
                      <div className="rounded-lg border border-espresso/8 bg-stone-50/90 px-2.5 py-1.5">
                        <Coffee className="size-3.5 text-espresso/65" />
                        <p className="mt-0.5 text-[11px] font-medium text-espresso/60">
                          Details
                        </p>
                        <p className="truncate text-[11px] font-semibold text-espresso/90">
                          {amenitySummary}
                        </p>
                      </div>
                      <div className="col-span-2 rounded-lg border border-espresso/8 bg-stone-50/90 px-2.5 py-1.5 sm:col-span-1">
                        <Clock className="size-3.5 text-espresso/65" />
                        <p className="mt-0.5 text-[11px] font-medium text-espresso/60">
                          Schedule
                        </p>
                        <p className="truncate text-[11px] font-semibold text-espresso/90">
                          {spot.openingHours ?? "Unlisted"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-espresso/10 pt-3">
                      <button
                        type="button"
                        onClick={() => setTab("route")}
                        className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-xs font-semibold text-espresso/80 transition hover:text-caramel-ink"
                      >
                        <Navigation className="size-3.5 shrink-0 text-caramel" />
                        <span className="truncate">Get route to {spot.name}</span>
                      </button>
                      <Link
                        href={fullExplorerHref}
                        onClick={() => rememberFocusedNearbyCafe(spot)}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-caramel-ink transition hover:text-espresso"
                      >
                        Open full map
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    </div>
                  </>
                );
              })()
            ) : (
              <div className="py-4 text-center">
                <p className="text-xs font-semibold text-espresso">
                  No mapped cafes within 5 km of this pin yet
                </p>
                <p className="mt-1 text-[11px] text-espresso/60">
                  Drag the map above or open the full explorer to search a wider
                  10 km radius.
                </p>
                <Link
                  href="/explore"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-caramel-ink hover:text-espresso"
                >
                  Open full explorer
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : tab === "route" ? (
        <div
          role="tabpanel"
          aria-label="Turn-by-turn route preview"
          className={isPhone ? "p-3" : "p-4 sm:p-5"}
        >
          {selectedSpot && routeOrigin ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-caramel-ink">
                    Route to {selectedSpot.cafe.name}
                  </p>
                  <h3 className="mt-0.5 font-display text-xl font-bold text-espresso">
                    {routeLoading ? (
                      <span className="inline-flex items-center gap-2 text-base">
                        <Loader2 className="size-4 animate-spin text-caramel" />
                        Calculating route…
                      </span>
                    ) : activeRoute ? (
                      <>
                        {formatDuration(activeRoute.durationSeconds)}{" "}
                        {travelMode === "walking" ? "walk" : "drive"}
                        <span className="ml-2 font-mono text-sm font-medium text-espresso/60">
                          {formatDistance(activeRoute.distanceMeters / 1000)}
                        </span>
                      </>
                    ) : (
                      <>
                        {spotDistance ?? "Nearby"}
                        <span className="ml-2 text-xs font-normal text-espresso/60">
                          straight-line
                        </span>
                      </>
                    )}
                  </h3>
                </div>

                <div className="inline-flex rounded-xl border border-espresso/12 bg-stone-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setTravelMode("walking")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${travelMode === "walking"
                        ? "bg-espresso text-cream"
                        : "text-espresso/65 hover:text-espresso"
                      }`}
                  >
                    <Footprints className="size-3.5" />
                    Walk
                  </button>
                  <button
                    type="button"
                    onClick={() => setTravelMode("driving")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${travelMode === "driving"
                        ? "bg-espresso text-cream"
                        : "text-espresso/65 hover:text-espresso"
                      }`}
                  >
                    <Car className="size-3.5" />
                    Drive
                  </button>
                </div>
              </div>

              <div className="mt-3 overflow-hidden rounded-xl border border-espresso/10">
                <RouteMap
                  cafe={{
                    name: selectedSpot.cafe.name,
                    lat: selectedSpot.cafe.lat,
                    lng: selectedSpot.cafe.lng,
                  }}
                  origin={routeOrigin}
                  geometry={activeRoute?.geometry ?? null}
                  mode={travelMode}
                  steps={activeRoute?.steps ?? []}
                  className={isPhone ? "h-28" : "h-36 sm:h-40"}
                />
              </div>

              {activeRoute && activeRoute.steps.length > 0 && (
                <ol className="mt-3.5 space-y-2">
                  {activeRoute.steps.slice(0, 3).map((step, index) => (
                    <li
                      key={`${index}-${step.instruction}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-espresso/8 bg-stone-50/80 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-espresso font-mono text-[10px] font-bold text-cream">
                          {index + 1}
                        </span>
                        <span className="truncate text-xs font-medium text-espresso">
                          {step.instruction}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-espresso/60">
                        {formatDistance(step.distanceMeters / 1000)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}

              <div className="mt-3.5 flex items-center justify-between border-t border-espresso/10 pt-3 text-xs">
                <span className="text-espresso/60">
                  {activeRoute
                    ? `${activeRoute.steps.length} total steps via ${activeRoute.provider}`
                    : "In-app pedestrian & driving directions"}
                </span>
                <Link
                  href={fullExplorerHref}
                  onClick={() => {
                    if (selectedSpot?.kind === "osm") {
                      rememberFocusedNearbyCafe(selectedSpot.cafe);
                    }
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-caramel-ink hover:text-espresso"
                >
                  Full route &amp; steps
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </div>
            </>
          ) : (
            <div className="py-8 text-center text-xs text-espresso/65">
              Select a cafe on the map tab first to preview turn-by-turn
              directions.
            </div>
          )}
        </div>
      ) : (
        /* Tab 3: Specs / Work Score Breakdown */
        <div
          role="tabpanel"
          aria-label="Cafe work specs preview"
          className={isPhone ? "p-3" : "p-4 sm:p-5"}
        >
          {selectedSpot?.kind === "curated" ? (
            (() => {
              const cafe = selectedSpot.cafe;
              const { score } = getWorkScore(cafe);
              const budget = estimateStay(cafe);
              return (
                <>
                  <div className="flex items-start justify-between gap-4 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5">
                    <div>
                      <p className="text-xs font-semibold text-emerald-900/80">
                        {cafe.name}
                      </p>
                      <p className="mt-1 font-display text-3xl font-bold leading-none text-emerald-950">
                        {score.toFixed(1)}
                        <span className="text-base font-semibold text-emerald-900/65">
                          /5
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-medium text-emerald-900/80">
                        Verified work &amp; study score
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-espresso/75 ring-1 ring-espresso/10">
                      <Clock className="size-3 text-caramel" />
                      Verified
                    </span>
                  </div>

                  <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-espresso/8 bg-stone-50/80 p-3">
                      <Wifi className="size-4 text-caramel" />
                      <p className="mt-1 text-xs font-medium text-espresso/60">
                        Wi-Fi speed
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-espresso">
                        {cafe.wifiMbps ? `${cafe.wifiMbps} Mbps` : "No Wi-Fi"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-espresso/8 bg-stone-50/80 p-3">
                      <Plug className="size-4 text-caramel" />
                      <p className="mt-1 text-xs font-medium text-espresso/60">
                        Power outlets
                      </p>
                      <p className="mt-1 text-sm font-bold text-espresso">
                        {outletLabel(cafe.outletCoverage)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-espresso/8 bg-stone-50/80 p-3">
                      <Volume2 className="size-4 text-caramel" />
                      <p className="mt-1 text-xs font-medium text-espresso/60">
                        Noise level
                      </p>
                      <p className="mt-1 text-sm font-bold text-espresso">
                        {noiseLabel(cafe.noiseLevel)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-espresso/8 bg-stone-50/80 p-3">
                      <Banknote className="size-4 text-caramel" />
                      <p className="mt-1 text-xs font-medium text-espresso/60">
                        3-hour stay
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-espresso">
                        ~₱{budget}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-espresso/75">
                      Laptop: {cafe.laptopPolicy}
                    </span>
                    {cafe.studentDiscount && (
                      <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-espresso/75">
                        Student discount
                      </span>
                    )}
                    {cafe.gcash && (
                      <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-espresso/75">
                        GCash
                      </span>
                    )}
                  </div>
                </>
              );
            })()
          ) : selectedSpot?.kind === "osm" ? (
            (() => {
              const spot = selectedSpot.cafe;
              const status = getOsmOpenStatus(spot.openingHours, now);
              return (
                <>
                  <div className="rounded-xl border border-espresso/10 bg-cream/70 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-caramel-ink">
                          OpenStreetMap live listing
                        </p>
                        <h3 className="mt-0.5 font-display text-lg font-bold text-espresso">
                          {spot.name}
                        </h3>
                        <p className="text-xs text-espresso/65">
                          {spot.address}
                          {spot.city ? `, ${spot.city}` : ""}
                        </p>
                      </div>
                      <OsmStatusBadge status={status} />
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-espresso/8 bg-stone-50/80 p-3">
                      <p className="text-xs font-medium text-espresso/60">
                        Opening hours
                      </p>
                      <p className="mt-1 text-xs font-semibold text-espresso">
                        {spot.openingHours ?? "Not listed on OSM yet"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-espresso/8 bg-stone-50/80 p-3">
                      <p className="text-xs font-medium text-espresso/60">
                        Known tags
                      </p>
                      <p className="mt-1 text-xs font-semibold text-espresso">
                        {[
                          spot.wifiTag,
                          spot.aircon !== null
                            ? spot.aircon
                              ? "Aircon"
                              : "Open-air"
                            : null,
                          spot.outdoorSeating ? "Outdoor seating" : null,
                        ]
                          .filter(Boolean)
                          .join(", ") || "Coffee shop"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 rounded-xl border border-dashed border-espresso/20 bg-white p-3.5">
                    <p className="text-xs font-semibold text-espresso">
                      Visited {spot.name} in {spot.city || displayAreaName}?
                    </p>
                    <p className="mt-0.5 text-[11px] leading-4 text-espresso/65">
                      Add Wi-Fi Mbps, power outlet count, noise level, and 3-hr
                      drink prices to unlock its Work Score.
                    </p>
                    <Link
                      href={buildSuggestUrlFromNearby(spot)}
                      className="mt-2.5 inline-flex h-8 items-center rounded-lg bg-espresso px-3 text-xs font-semibold text-cream transition hover:bg-espresso/90"
                    >
                      Add work specs
                    </Link>
                  </div>
                </>
              );
            })()
          ) : (
            <div className="py-8 text-center text-xs text-espresso/65">
              Allow GPS or pick a neighborhood to inspect cafe specs.
            </div>
          )}
        </div>
      )}
      </div>

      {/* Official Mobile Bottom Nav Inside Phone Mockup */}
      {isPhone && (
        <nav
          aria-label="In-phone KapeWhere navigation"
          className="grid shrink-0 grid-cols-4 border-t border-espresso/12 bg-[#FAF7F2]/95 px-1 py-1"
        >
          <Link
            href="/"
            className="flex flex-col items-center justify-center gap-0.5 py-0.5 text-espresso/55 hover:text-espresso"
          >
            <Home className="size-3.5" aria-hidden="true" />
            <span className="text-[9px] font-medium">Home</span>
          </Link>
          <Link
            href="/explore"
            className="flex flex-col items-center justify-center gap-0.5 py-0.5"
          >
            <span className="grid h-4 w-7 place-items-center rounded-full bg-espresso text-cream">
              <Compass className="size-3" aria-hidden="true" />
            </span>
            <span className="text-[9px] font-semibold text-espresso">
              Explore
            </span>
          </Link>
          <Link
            href="/cafes"
            className="flex flex-col items-center justify-center gap-0.5 py-0.5 text-espresso/55 hover:text-espresso"
          >
            <Coffee className="size-3.5" aria-hidden="true" />
            <span className="text-[9px] font-medium">Cafés</span>
          </Link>
          <Link
            href="/me"
            className="flex flex-col items-center justify-center gap-0.5 py-0.5 text-espresso/55 hover:text-espresso"
          >
            <User className="size-3.5" aria-hidden="true" />
            <span className="text-[9px] font-medium">Account</span>
          </Link>
        </nav>
      )}
    </div>
  );
}
