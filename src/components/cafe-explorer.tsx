"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import {
  ArrowDownWideNarrow,
  ArrowRight,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { CafeCard } from "@/components/cafe-card";
import DitherBackground from "@/components/dither-background";
import LocationPromptModal from "@/components/location-prompt-modal";
import NearbyCafeDetail from "@/components/nearby-cafe-detail";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import { SaveCafeButton } from "@/components/save-cafe-button";
import { findPresetArea, STARTER_AREAS, type AreaPreset } from "@/lib/areas";
import {
  distanceKm,
  estimateStay,
  formatDistance,
  getWorkScore,
  isOpenNow,
} from "@/lib/cafes";
import {
  CLEAR_AREA_EVENT,
  EXTERNAL_NAV_EVENT,
  FOCUS_SAVED_CAFE_EVENT,
  getServerUrlSnapshot,
  getUrlSnapshot,
  OPEN_PROMPT_EVENT,
  publishAreaIndicator,
  REQUEST_LOCATE_EVENT,
  RESET_EXPLORER_EVENT,
  SELECT_PRESET_EVENT,
  subscribeToUrl,
  writeExplorerUrl as writeUrl,
} from "@/lib/explorer-nav";
import {
  buildSuggestUrlFromNearby,
  getOsmOpenStatus,
  readFocusedNearbyCafe,
  type NearbyCafe,
} from "@/lib/nearby";
import {
  findSavedCafeById,
  savedCafeToFallbackNearby,
  toSavedFromNearby,
  type SavedCafe,
} from "@/lib/saved-cafes";
import type { Cafe } from "@/lib/types";

const CafeMap = dynamic(() => import("@/components/cafe-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center bg-[#e9e3d8] text-sm text-espresso/65">
      Loading map…
    </div>
  ),
});

const FILTERS = [
  { key: "openNow", label: "Open now" },
  { key: "outlets", label: "Outlets" },
  { key: "quiet", label: "Quiet" },
  { key: "fastWifi", label: "Fast wifi" },
  { key: "aircon", label: "Aircon" },
  { key: "budget", label: "Under ₱250 / 3 hrs" },
  { key: "student", label: "Student discount" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];
type Filters = Record<FilterKey, boolean>;
type SortKey = "work" | "price" | "distance";
type PermissionStatusValue =
  | "unknown"
  | "prompt"
  | "granted"
  | "denied"
  | "unavailable";

const FILTER_KEYS = FILTERS.map((filter) => filter.key);
const RADIUS_OPTIONS = [1, 3, 5, 10] as const;
const LOCATION_DISMISS_KEY = "kapewhere:location-prompt-dismissed";

const EMPTY_FILTERS: Filters = {
  openNow: false,
  outlets: false,
  quiet: false,
  fastWifi: false,
  aircon: false,
  budget: false,
  student: false,
};

function filtersFromParams(params: URLSearchParams): Filters {
  const next = { ...EMPTY_FILTERS };
  for (const key of FILTER_KEYS) {
    next[key] = params.get(key) === "1";
  }
  return next;
}

function clearFocusParams(params: URLSearchParams) {
  params.delete("focus");
  params.delete("name");
  params.delete("address");
  params.delete("city");
  params.delete("hours");
}

function buildUrlFallbackNearby(
  urlParams: URLSearchParams,
  focusId: string,
  lat: number,
  lng: number,
): NearbyCafe | null {
  const name = urlParams.get("name")?.trim();
  if (!name) return null;
  return {
    id: focusId,
    name,
    lat,
    lng,
    address: urlParams.get("address")?.trim() ?? "",
    city: urlParams.get("city")?.trim() ?? urlParams.get("label")?.trim() ?? "",
    openingHours: urlParams.get("hours")?.trim() || null,
    wifiTag: null,
    wifiFee: null,
    aircon: null,
    outdoorSeating: null,
    phone: null,
    cuisine: [],
    website: null,
  };
}

function isSameCafeSpot(verified: Cafe, nearby: NearbyCafe): boolean {
  const km = distanceKm(verified, nearby);
  if (km < 0.04) return true;
  if (km < 0.12) {
    const a = verified.name.trim().toLowerCase();
    const b = nearby.name.trim().toLowerCase();
    return a === b || a.includes(b) || b.includes(a);
  }
  return false;
}

export default function CafeExplorer({ cafes }: { cafes: Cafe[] }) {
  const search = useSyncExternalStore(
    subscribeToUrl,
    getUrlSnapshot,
    getServerUrlSnapshot,
  );
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const query = params.get("q") ?? "";
  const filters = useMemo(() => filtersFromParams(params), [params]);
  const [sort, setSort] = useState<SortKey>("work");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const coordsRef = useRef(coords);
  useEffect(() => {
    coordsRef.current = coords;
  }, [coords]);
  const [searchCenter, setSearchCenter] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [areaLabel, setAreaLabel] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [permissionState, setPermissionState] =
    useState<PermissionStatusValue>("unknown");
  const [locationPromptOpen, setLocationPromptOpen] = useState(false);
  const [showManualMap, setShowManualMap] = useState(false);
  const [areaSearching, setAreaSearching] = useState(false);
  const [areaSearchError, setAreaSearchError] = useState<string | null>(null);
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [showNearby, setShowNearby] = useState(true);
  const [nearbyResult, setNearbyResult] = useState<{
    key: string;
    cafes: NearbyCafe[];
    error: string | null;
  } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(
    cafes[0]?.id ?? null,
  );
  const [focusedFallback, setFocusedFallback] = useState<NearbyCafe | null>(
    null,
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  const hasSampleData = useMemo(
    () => cafes.some((cafe) => cafe.isSample),
    [cafes],
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const areaCenter = searchCenter ?? coords;
  const hasArea = Boolean(areaCenter);
  const effectiveSort: SortKey =
    cafes.length === 0 && hasArea ? "distance" : sort;
  const isCustomArea = Boolean(
    coords && searchCenter && distanceKm(coords, searchCenter) > 0.5,
  );
  const fetchRadius = radiusKm !== null && radiusKm <= 5 ? 5 : 10;

  const activeNearbyKey =
    areaCenter && showNearby
      ? `${areaCenter.lat.toFixed(4)}:${areaCenter.lng.toFixed(4)}:${fetchRadius}`
      : null;

  useEffect(() => {
    if (!areaCenter || !showNearby || !activeNearbyKey) return;

    const controller = new AbortController();
    const targetKey = activeNearbyKey;

    async function loadNearby() {
      if (!areaCenter) return;

      try {
        const url = `/api/nearby-cafes?lat=${encodeURIComponent(areaCenter.lat)}&lng=${encodeURIComponent(areaCenter.lng)}&radiusKm=${fetchRadius}`;
        const response = await fetch(url, { signal: controller.signal });
        const json = (await response.json()) as {
          cafes?: NearbyCafe[];
          error?: string;
        };

        if (controller.signal.aborted) return;

        if (!response.ok) {
          setNearbyResult({
            key: targetKey,
            cafes: [],
            error:
              json.error ?? "Could not load nearby OpenStreetMap cafes.",
          });
          return;
        }

        setNearbyResult({
          key: targetKey,
          cafes: json.cafes ?? [],
          error: null,
        });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setNearbyResult({
          key: targetKey,
          cafes: [],
          error: "Could not load nearby OpenStreetMap cafes.",
        });
      }
    }

    void loadNearby();

    return () => controller.abort();
  }, [activeNearbyKey, areaCenter, fetchRadius, showNearby]);

  const nearbyCafes = useMemo(
    () =>
      activeNearbyKey && nearbyResult?.key === activeNearbyKey
        ? nearbyResult.cafes
        : [],
    [activeNearbyKey, nearbyResult],
  );
  const nearbyLoading = Boolean(
    activeNearbyKey && nearbyResult?.key !== activeNearbyKey,
  );
  const nearbyError =
    activeNearbyKey && nearbyResult?.key === activeNearbyKey
      ? nearbyResult.error
      : null;

  const distances = useMemo(() => {
    if (!areaCenter) return null;
    return new Map(
      cafes.map((cafe) => [cafe.id, distanceKm(areaCenter, cafe)] as const),
    );
  }, [areaCenter, cafes]);

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    const list = cafes.filter((cafe) => {
      if (needle) {
        const haystack = [
          cafe.name,
          cafe.neighborhood,
          cafe.city,
          cafe.address,
          ...cafe.tags,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }

      if (filters.openNow && now && !isOpenNow(cafe, now)) return false;
      if (filters.outlets && cafe.outletCoverage === "none") return false;
      if (filters.quiet && cafe.noiseLevel !== "quiet") return false;
      if (filters.fastWifi && (cafe.wifiMbps ?? 0) < 25) return false;
      if (filters.aircon && !cafe.aircon) return false;
      if (filters.budget && estimateStay(cafe, 3) > 250) return false;
      if (filters.student && !cafe.studentDiscount) return false;

      if (areaCenter && radiusKm !== null) {
        const km = distances?.get(cafe.id);
        if (km === undefined || km > radiusKm) return false;
      }

      return true;
    });

    if (effectiveSort === "distance" && distances) {
      return [...list].sort(
        (a, b) =>
          (distances.get(a.id) ?? Number.POSITIVE_INFINITY) -
          (distances.get(b.id) ?? Number.POSITIVE_INFINITY),
      );
    }

    if (effectiveSort === "price") {
      return [...list].sort(
        (a, b) => estimateStay(a, 3) - estimateStay(b, 3),
      );
    }

    return [...list].sort(
      (a, b) => getWorkScore(b).score - getWorkScore(a).score,
    );
  }, [areaCenter, cafes, distances, effectiveSort, filters, now, query, radiusKm]);

  const hasWorkAttributeFilter =
    cafes.length > 0 &&
    (filters.outlets ||
      filters.quiet ||
      filters.fastWifi ||
      filters.aircon ||
      filters.budget ||
      filters.student);

  const visibleNearby = useMemo(() => {
    if (!areaCenter || !showNearby || hasWorkAttributeFilter) return [];

    const needle = query.trim().toLowerCase();

    return nearbyCafes.filter((nearby) => {
      if (cafes.some((verified) => isSameCafeSpot(verified, nearby))) {
        return false;
      }
      if (radiusKm !== null && distanceKm(areaCenter, nearby) > radiusKm) {
        return false;
      }
      if (
        filters.openNow &&
        now &&
        getOsmOpenStatus(nearby.openingHours, now).state !== "open"
      ) {
        return false;
      }
      if (needle) {
        const haystack = [nearby.name, nearby.address, nearby.city]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [
    areaCenter,
    cafes,
    filters.openNow,
    hasWorkAttributeFilter,
    nearbyCafes,
    now,
    query,
    radiusKm,
    showNearby,
  ]);

  function updateQuery(value: string) {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set("q", value);
    else next.delete("q");
    writeUrl(next);
  }

  function toggleFilter(key: FilterKey) {
    const next = new URLSearchParams(window.location.search);
    if (next.get(key) === "1") next.delete(key);
    else next.set(key, "1");
    writeUrl(next);
  }

  function clearAll() {
    const next = new URLSearchParams(window.location.search);
    for (const key of FILTER_KEYS) next.delete(key);
    next.delete("q");
    writeUrl(next);
    setRadiusKm(null);
    setGeoError(null);
    setAreaSearchError(null);
    if (!hasArea) setSort("work");
  }

  const clearLocation = useCallback(() => {
    const next = new URLSearchParams(window.location.search);
    next.delete("preset");
    next.delete("lat");
    next.delete("lng");
    next.delete("label");
    clearFocusParams(next);
    next.delete("locate");
    writeUrl(next);

    setCoords(null);
    setSearchCenter(null);
    setAreaLabel(null);
    setRadiusKm(null);
    setNearbyResult(null);
    setSelectedId(null);
    setFocusedFallback(null);
    setHoveredId(null);
    setGeoError(null);
    setAreaSearchError(null);
    setShowManualMap(false);
    if (sort === "distance") setSort("work");
  }, [sort]);

  const geocodeAndFocusArea = useCallback(
    async (needle: string, signal?: AbortSignal) => {
      setAreaSearching(true);
      setAreaSearchError(null);

      try {
        const response = await fetch(
          `/api/geocode?q=${encodeURIComponent(needle)}`,
          { signal },
        );
        const json = (await response.json()) as {
          label?: string;
          lat?: number;
          lng?: number;
          error?: string;
        };

        if (signal?.aborted) return;

        if (
          !response.ok ||
          typeof json.lat !== "number" ||
          typeof json.lng !== "number"
        ) {
          setAreaSearchError(
            json.error ??
              `No area matching "${needle}" was found. Try picking a neighborhood below.`,
          );
          return;
        }

        const label = json.label ?? needle;
        const next = new URLSearchParams(window.location.search);
        next.delete("q");
        next.delete("preset");
        clearFocusParams(next);
        next.set("lat", json.lat.toFixed(5));
        next.set("lng", json.lng.toFixed(5));
        next.set("label", label);
        writeUrl(next);
        setHoveredId(null);
        setSelectedId(null);
        setFocusedFallback(null);
        setSearchCenter({ lat: json.lat, lng: json.lng });
        setAreaLabel(label);
        setRadiusKm((prev) => prev ?? 5);
        setShowNearby(true);
        setLocationPromptOpen(false);
        if (coordsRef.current) setSort("distance");
      } catch (err) {
        if ((err as Error).name === "AbortError" || signal?.aborted) return;
        setAreaSearchError(
          "Area lookup failed. Pick a neighborhood or drag the map instead.",
        );
      } finally {
        if (!signal?.aborted) setAreaSearching(false);
      }
    },
    [],
  );

  const requestGeolocation = useCallback((overrideCenter = true) => {
    if (!("geolocation" in navigator)) {
      setPermissionState("unavailable");
      setGeoError("Geolocation isn't available in this browser.");
      return;
    }

    setLocating(true);
    setGeoError(null);
    setAreaSearchError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const pos = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        window.sessionStorage.removeItem(LOCATION_DISMISS_KEY);
        setCoords(pos);
        if (overrideCenter) {
          const next = new URLSearchParams(window.location.search);
          next.delete("preset");
          next.delete("lat");
          next.delete("lng");
          next.delete("label");
          clearFocusParams(next);
          next.delete("locate");
          writeUrl(next);
          setSearchCenter(pos);
          setAreaLabel(null);
          setFocusedFallback(null);
          setSort("distance");
          setRadiusKm(5);
          setShowNearby(true);
        }
        setGeoError(null);
        setPermissionState("granted");
        setLocationPromptOpen(false);
        setLocating(false);
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setPermissionState("denied");
        }
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Location permission was denied. Allow access in browser settings or pick an area below."
            : error.code === error.TIMEOUT
              ? "Getting your location timed out. Try again or pick an area below."
              : "We couldn't get your location. Try again or pick an area below.";

        setGeoError(message);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    const geocodeController = new AbortController();
    let permissionStatus: PermissionStatus | null = null;

    const onStatusChange = () => {
      if (cancelled || !permissionStatus) return;
      setPermissionState(permissionStatus.state);
      if (permissionStatus.state === "granted") {
        const urlParams = new URLSearchParams(window.location.search);
        const hasAreaParam = Boolean(
          urlParams.get("preset") ||
          (urlParams.get("lat") && urlParams.get("lng")) ||
          urlParams.get("q")?.trim(),
        );
        requestGeolocation(!hasAreaParam);
      }
    };

    async function initLocationPrompt() {
      await Promise.resolve();
      if (cancelled) return;

      const urlParams = new URLSearchParams(window.location.search);
      const rawPreset = urlParams.get("preset");
      const preset = rawPreset ? findPresetArea(rawPreset) : null;
      const rawLat = urlParams.get("lat");
      const rawLng = urlParams.get("lng");
      const urlLat =
        rawLat !== null && rawLat.trim() !== "" ? Number(rawLat) : Number.NaN;
      const urlLng =
        rawLng !== null && rawLng.trim() !== "" ? Number(rawLng) : Number.NaN;
      const hasUrlCoords =
        Number.isFinite(urlLat) &&
        Number.isFinite(urlLng) &&
        urlLat >= -90 &&
        urlLat <= 90 &&
        urlLng >= -180 &&
        urlLng <= 180;
      const urlFocus = urlParams.get("focus");
      const urlLocate = urlParams.get("locate") === "1";
      const urlQuery = urlParams.get("q")?.trim() ?? "";

      if (preset) {
        setSearchCenter({ lat: preset.lat, lng: preset.lng });
        setAreaLabel(preset.name);
        setRadiusKm(5);
        setShowNearby(true);
      } else if (hasUrlCoords) {
        setSearchCenter({ lat: urlLat, lng: urlLng });
        setAreaLabel(urlParams.get("label") || null);
        setRadiusKm(5);
        setShowNearby(true);
        if (urlFocus) {
          const savedMatch = findSavedCafeById(urlFocus);
          const fallback = savedMatch
            ? savedCafeToFallbackNearby(savedMatch)
            : (readFocusedNearbyCafe(urlFocus) ??
              buildUrlFallbackNearby(urlParams, urlFocus, urlLat, urlLng));
          if (fallback) {
            setFocusedFallback(fallback);
          }
          setSelectedId(urlFocus);
        }
      } else if (urlQuery && !urlLocate) {
        const queryPreset = findPresetArea(urlQuery);
        if (queryPreset) {
          const next = new URLSearchParams(window.location.search);
          next.delete("q");
          clearFocusParams(next);
          next.set("preset", queryPreset.name);
          writeUrl(next);
          setSearchCenter({ lat: queryPreset.lat, lng: queryPreset.lng });
          setAreaLabel(queryPreset.name);
          setRadiusKm(5);
          setShowNearby(true);
        } else {
          const needle = urlQuery.toLowerCase();
          const hasCuratedMatch = cafes.some((cafe) =>
            [cafe.name, cafe.neighborhood, cafe.city, cafe.address, ...cafe.tags]
              .join(" ")
              .toLowerCase()
              .includes(needle),
          );
          if (!hasCuratedMatch && urlQuery.length >= 2) {
            void geocodeAndFocusArea(urlQuery, geocodeController.signal);
          }
        }
      }

      if (urlLocate) {
        urlParams.delete("locate");
        writeUrl(urlParams);
        requestGeolocation(true);
        return;
      }

      const hasExplicitArea = Boolean(preset || hasUrlCoords || urlQuery);

      if (!("geolocation" in navigator)) {
        setPermissionState("unavailable");
        return;
      }

      const dismissed =
        window.sessionStorage.getItem(LOCATION_DISMISS_KEY) === "1";

      if ("permissions" in navigator) {
        try {
          const status = await navigator.permissions.query({
            name: "geolocation",
          });
          if (cancelled) return;
          permissionStatus = status;
          setPermissionState(status.state);
          status.addEventListener("change", onStatusChange);

          if (status.state === "granted") {
            requestGeolocation(!hasExplicitArea);
          } else if (
            status.state === "prompt" &&
            !dismissed &&
            !hasExplicitArea
          ) {
            setLocationPromptOpen(true);
          }
          return;
        } catch {
          // Fall back when Permissions API rejects geolocation queries.
        }
      }

      window.requestAnimationFrame(() => {
        if (!cancelled && !dismissed && !hasExplicitArea) {
          setPermissionState("prompt");
          setLocationPromptOpen(true);
        }
      });
    }

    void initLocationPrompt();

    return () => {
      cancelled = true;
      geocodeController.abort();
      permissionStatus?.removeEventListener("change", onStatusChange);
    };
  }, [cafes, geocodeAndFocusArea, requestGeolocation]);

  const dismissLocationPrompt = useCallback(() => {
    window.sessionStorage.setItem(LOCATION_DISMISS_KEY, "1");
    setLocationPromptOpen(false);
  }, []);

  const openManualMap = useCallback(() => {
    window.sessionStorage.setItem(LOCATION_DISMISS_KEY, "1");
    setLocationPromptOpen(false);
    setShowManualMap(true);
  }, []);

  const selectAreaPreset = useCallback(
    (preset: AreaPreset) => {
      const next = new URLSearchParams(window.location.search);
      next.delete("q");
      next.delete("lat");
      next.delete("lng");
      next.delete("label");
      clearFocusParams(next);
      next.set("preset", preset.name);
      writeUrl(next);
      setHoveredId(null);
      setSelectedId(null);
      setFocusedFallback(null);
      setSearchCenter({ lat: preset.lat, lng: preset.lng });
      setAreaLabel(preset.name);
      setRadiusKm((prev) => prev ?? 5);
      setShowNearby(true);
      setAreaSearchError(null);
      setLocationPromptOpen(false);
      if (coords) setSort("distance");
    },
    [coords],
  );

  const handleSearchSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const needle = query.trim();
      if (!needle) return;

      const preset = findPresetArea(needle);
      if (preset) {
        selectAreaPreset(preset);
        return;
      }

      const shouldGeocodeArea =
        !hasArea || (filtered.length === 0 && visibleNearby.length === 0);
      if (!shouldGeocodeArea) return;

      await geocodeAndFocusArea(needle);
    },
    [
      filtered.length,
      geocodeAndFocusArea,
      hasArea,
      query,
      selectAreaPreset,
      visibleNearby.length,
    ],
  );

  const handleSearchArea = useCallback((center: { lat: number; lng: number }) => {
    const next = new URLSearchParams(window.location.search);
    next.delete("preset");
    next.delete("lat");
    next.delete("lng");
    next.delete("label");
    clearFocusParams(next);
    writeUrl(next);
    setHoveredId(null);
    setSelectedId(null);
    setFocusedFallback(null);
    setSearchCenter(center);
    setAreaLabel(null);
    setAreaSearchError(null);
    setRadiusKm((prev) => prev ?? 5);
    setShowNearby(true);
  }, []);

  useEffect(() => {
    if (!areaCenter) {
      publishAreaIndicator({ active: false, isGps: false, label: null });
      return;
    }
    const isUsingGps = Boolean(coords && !isCustomArea && !areaLabel);
    publishAreaIndicator({
      active: true,
      isGps: isUsingGps,
      label: areaLabel ?? (isUsingGps ? "Near you" : "Map area"),
    });
  }, [areaCenter, areaLabel, coords, isCustomArea]);

  useEffect(() => {
    const onReset = () => {
      setSelectedId(null);
      setFocusedFallback(null);
      setHoveredId(null);
      setShowManualMap(false);
    };
    const onLocate = () => {
      setSelectedId(null);
      setFocusedFallback(null);
      requestGeolocation(true);
    };
    const onSelectPreset = (event: Event) => {
      const preset = (event as CustomEvent<AreaPreset>).detail;
      if (preset) selectAreaPreset(preset);
    };
    const onClearArea = () => {
      clearLocation();
    };
    const onOpenPrompt = () => {
      if (areaCenter) return;
      if (permissionState === "granted") {
        requestGeolocation(true);
      } else {
        setLocationPromptOpen(true);
      }
    };
    const onFocusSaved = (event: Event) => {
      const item = (event as CustomEvent<SavedCafe>).detail;
      if (!item) return;
      const next = new URLSearchParams(window.location.search);
      next.delete("q");
      next.delete("preset");
      next.set("lat", String(item.lat));
      next.set("lng", String(item.lng));
      next.set("label", item.city || item.name);
      next.set("focus", item.id);
      writeUrl(next);

      setHoveredId(null);
      setSearchCenter({ lat: item.lat, lng: item.lng });
      setAreaLabel(item.city || item.name);
      setRadiusKm(5);
      setShowNearby(true);
      setLocationPromptOpen(false);
      setFocusedFallback(savedCafeToFallbackNearby(item));
      setSelectedId(item.id);
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    };

    const onExternalNav = () => {
      if (window.location.pathname !== "/explore") return;
      const urlParams = new URLSearchParams(window.location.search);
      const rawPreset = urlParams.get("preset");
      const preset = rawPreset ? findPresetArea(rawPreset) : null;
      const rawLat = urlParams.get("lat");
      const rawLng = urlParams.get("lng");
      const urlLat =
        rawLat !== null && rawLat.trim() !== "" ? Number(rawLat) : Number.NaN;
      const urlLng =
        rawLng !== null && rawLng.trim() !== "" ? Number(rawLng) : Number.NaN;
      const hasUrlCoords =
        Number.isFinite(urlLat) &&
        Number.isFinite(urlLng) &&
        urlLat >= -90 &&
        urlLat <= 90 &&
        urlLng >= -180 &&
        urlLng <= 180;
      const urlFocus = urlParams.get("focus");

      setHoveredId(null);
      setAreaSearchError(null);

      if (preset) {
        setSearchCenter({ lat: preset.lat, lng: preset.lng });
        setAreaLabel(preset.name);
        setRadiusKm((prev) => prev ?? 5);
        setShowNearby(true);
        setSelectedId(null);
        setFocusedFallback(null);
        return;
      }

      if (hasUrlCoords) {
        setSearchCenter({ lat: urlLat, lng: urlLng });
        setAreaLabel(urlParams.get("label") || null);
        setRadiusKm((prev) => prev ?? 5);
        setShowNearby(true);
        if (urlFocus) {
          const savedMatch = findSavedCafeById(urlFocus);
          const fallback = savedMatch
            ? savedCafeToFallbackNearby(savedMatch)
            : (readFocusedNearbyCafe(urlFocus) ??
              buildUrlFallbackNearby(urlParams, urlFocus, urlLat, urlLng));
          setFocusedFallback(fallback);
          setSelectedId(urlFocus);
        } else {
          setSelectedId(null);
          setFocusedFallback(null);
        }
        return;
      }

      setSelectedId(null);
      setFocusedFallback(null);
      if (coordsRef.current) {
        setSearchCenter(coordsRef.current);
        setAreaLabel(null);
      } else {
        setSearchCenter(null);
        setAreaLabel(null);
      }
    };

    window.addEventListener("popstate", onExternalNav);
    window.addEventListener(EXTERNAL_NAV_EVENT, onExternalNav);
    window.addEventListener(RESET_EXPLORER_EVENT, onReset);
    window.addEventListener(REQUEST_LOCATE_EVENT, onLocate);
    window.addEventListener(SELECT_PRESET_EVENT, onSelectPreset);
    window.addEventListener(CLEAR_AREA_EVENT, onClearArea);
    window.addEventListener(OPEN_PROMPT_EVENT, onOpenPrompt);
    window.addEventListener(FOCUS_SAVED_CAFE_EVENT, onFocusSaved);
    return () => {
      window.removeEventListener("popstate", onExternalNav);
      window.removeEventListener(EXTERNAL_NAV_EVENT, onExternalNav);
      window.removeEventListener(RESET_EXPLORER_EVENT, onReset);
      window.removeEventListener(REQUEST_LOCATE_EVENT, onLocate);
      window.removeEventListener(SELECT_PRESET_EVENT, onSelectPreset);
      window.removeEventListener(CLEAR_AREA_EVENT, onClearArea);
      window.removeEventListener(OPEN_PROMPT_EVENT, onOpenPrompt);
      window.removeEventListener(FOCUS_SAVED_CAFE_EVENT, onFocusSaved);
    };
  }, [
    areaCenter,
    clearLocation,
    permissionState,
    requestGeolocation,
    selectAreaPreset,
  ]);

  const totalMapPins = filtered.length + visibleNearby.length;
  const selectedNearby = useMemo(
    () =>
      nearbyCafes.find((cafe) => cafe.id === selectedId) ??
      (focusedFallback?.id === selectedId ? focusedFallback : null),
    [focusedFallback, nearbyCafes, selectedId],
  );
  const isFocusedNearby = Boolean(areaCenter && selectedNearby);

  const closeFocusedNearby = useCallback(() => {
    setSelectedId(null);
    setFocusedFallback(null);
    const next = new URLSearchParams(window.location.search);
    if (
      next.has("focus") ||
      next.has("name") ||
      next.has("address") ||
      next.has("city") ||
      next.has("hours")
    ) {
      clearFocusParams(next);
      writeUrl(next);
    }
  }, []);

  useEffect(() => {
    if (!isFocusedNearby) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeFocusedNearby();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeFocusedNearby, isFocusedNearby]);

  const selectNearbyCafe = useCallback((id: string) => {
    setHoveredId(null);
    setFocusedFallback(null);
    setSelectedId(id);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }, []);

  const handleMapSelect = useCallback(
    (id: string) => {
      if (id.startsWith("osm:")) {
        selectNearbyCafe(id);
      } else {
        setSelectedId(id);
      }
    },
    [selectNearbyCafe],
  );

  if (areaCenter && selectedNearby) {
    return (
      <NearbyCafeDetail
        cafe={selectedNearby}
        userLocation={coords}
        distanceOrigin={coords ?? areaCenter}
        totalCount={filtered.length + visibleNearby.length}
        radiusKm={radiusKm}
        now={now}
        onClose={closeFocusedNearby}
      />
    );
  }

  const visibleFilters =
    cafes.length > 0
      ? FILTERS
      : FILTERS.filter((filter) => filter.key === "openNow");
  const isHeroFocusOnly = !hasArea && !showManualMap;
  const showExplorerWorkspace = hasArea || showManualMap || cafes.length > 0;

  return (
    <>
      <LocationPromptModal
        open={locationPromptOpen}
        locating={locating}
        permissionDenied={permissionState === "denied"}
        errorMessage={geoError}
        onAllowLocation={() => requestGeolocation(true)}
        onSelectArea={selectAreaPreset}
        onDismiss={dismissLocationPrompt}
        onBrowseMap={openManualMap}
      />

      <section
        className={`relative overflow-hidden ${showExplorerWorkspace ? "border-b border-espresso/10" : ""}`}
      >
        <DitherBackground />
        <div
          className={`relative mx-auto w-full max-w-6xl px-4 ${
            hasArea
              ? "py-4 sm:py-5"
              : isHeroFocusOnly
                ? cafes.length === 0
                  ? "flex min-h-[calc(100svh-12.5rem)] flex-col justify-center py-10 sm:py-16"
                  : "flex min-h-[calc(100svh-4.5rem)] flex-col justify-center py-10 sm:py-16"
                : "pb-6 pt-6 sm:pb-10 sm:pt-11"
          }`}
        >
          {!hasArea && (
            <>
              <h1 className="max-w-3xl font-display text-3xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
                Find a cafe{" "}
                <span className="text-caramel">worth the trip.</span>
              </h1>
              <p className="mt-2.5 max-w-xl text-sm leading-6 text-espresso/70 sm:mt-3 sm:text-base sm:leading-7">
                See open hours, photos, and step-by-step routes nearby — whether
                it&apos;s a quick coffee run, catching up, or settling in.
              </p>
            </>
          )}

          <form
            onSubmit={handleSearchSubmit}
            className={`flex flex-col gap-2.5 sm:flex-row ${hasArea ? "max-w-3xl" : "mt-5 max-w-2xl sm:mt-6"
              }`}
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-espresso/40 sm:left-4 sm:size-5" />
              <input
                value={query}
                onChange={(event) => {
                  setAreaSearchError(null);
                  updateQuery(event.target.value);
                }}
                placeholder={
                  hasArea
                    ? "Filter cafes or jump to a city…"
                    : "Search city or area (e.g. Makati)…"
                }
                aria-label="Search cafes or areas"
                className={`${hasArea ? "h-11 sm:h-12" : "h-12 sm:h-13"
                  } w-full rounded-xl border border-espresso/15 bg-white/95 pl-10 pr-20 text-sm text-espresso shadow-sm outline-none transition placeholder:text-espresso/50 focus:border-caramel/60 focus:ring-4 focus:ring-caramel/10 sm:pl-12`}
              />
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setAreaSearchError(null);
                      updateQuery("");
                    }}
                    aria-label="Clear search"
                    className="grid size-7 place-items-center rounded-full text-espresso/45 transition hover:bg-espresso/5 hover:text-espresso"
                  >
                    <X className="size-4" />
                  </button>
                )}
                {query.trim().length >= 2 && (
                  <button
                    type="submit"
                    disabled={areaSearching}
                    aria-label="Search area"
                    className="inline-flex h-7 items-center gap-1 rounded-lg bg-espresso px-2.5 text-[11px] font-semibold text-cream transition hover:bg-espresso/90 disabled:opacity-60"
                  >
                    {areaSearching ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <>
                        Go
                        <ArrowRight className="size-3" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => requestGeolocation(true)}
              disabled={locating}
              aria-busy={locating}
              className={`inline-flex ${hasArea ? "h-11 sm:h-12" : "h-12 sm:h-13"
                } items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-sm transition disabled:cursor-wait disabled:opacity-70 ${coords
                  ? "border border-espresso/15 bg-white/95 text-espresso hover:border-espresso/30 hover:bg-white"
                  : "bg-espresso text-cream shadow-md shadow-espresso/15 hover:bg-espresso/90"
                }`}
            >
              {locating && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {locating ? (
                "Locating…"
              ) : coords ? (
                "Update location"
              ) : (
                "Find cafes near me"
              )}
            </button>
          </form>

          {!hasArea && (
            <div className="mt-3.5 space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-espresso/55">
                  Popular areas:
                </span>
                {STARTER_AREAS.map((area) => (
                  <button
                    key={area.name}
                    type="button"
                    onClick={() => selectAreaPreset(area)}
                    className="inline-flex items-center rounded-full border border-espresso/12 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-espresso/75 transition hover:border-caramel/40 hover:bg-white hover:text-espresso"
                  >
                    {area.name}
                  </button>
                ))}
              </div>
              {isHeroFocusOnly && cafes.length === 0 && (
                <p className="text-xs text-espresso/55">
                  Or{" "}
                  <Link
                    href="/cafes"
                    className="font-medium text-espresso/75 underline decoration-espresso/20 underline-offset-4 transition hover:text-espresso"
                  >
                    browse all districts
                  </Link>{" "}
                  ·{" "}
                  <button
                    type="button"
                    onClick={openManualMap}
                    className="font-medium text-espresso/75 underline decoration-espresso/20 underline-offset-4 transition hover:text-espresso"
                  >
                    open live map
                  </button>
                </p>
              )}
            </div>
          )}

          {(geoError || areaSearchError) && (
            <p
              className="mt-2.5 text-xs text-amber-800"
              role="alert"
            >
              {areaSearchError ?? geoError}
            </p>
          )}

          {!geoError && permissionState === "denied" && !hasArea && (
            <div
              className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-3"
              role="status"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-espresso">
                  Location is off in your browser
                </p>
                <p className="mt-0.5 text-xs leading-5 text-espresso/65">
                  Enable it in site settings, or pick a neighborhood above to
                  keep exploring.
                </p>
                <button
                  type="button"
                  onClick={() => setLocationPromptOpen(true)}
                  className="mt-1.5 text-[11px] font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2 transition hover:text-espresso"
                >
                  See location options
                </button>
              </div>
            </div>
          )}

          {hasArea && (
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 rounded-xl border border-espresso/10 bg-white/80 px-3 py-2 shadow-sm backdrop-blur">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso/75">
                <span
                  className={`size-1.5 rounded-full ${isCustomArea || !coords ? "bg-caramel" : "bg-emerald-600"
                    }`}
                />
                {areaLabel
                  ? areaLabel
                  : !coords
                    ? "Searched map area"
                    : isCustomArea
                      ? "Searching map area"
                      : "Near your location"}
              </span>
              {isCustomArea && coords && (
                <button
                  type="button"
                  onClick={() => {
                    const next = new URLSearchParams(window.location.search);
                    next.delete("preset");
                    next.delete("lat");
                    next.delete("lng");
                    next.delete("label");
                    clearFocusParams(next);
                    writeUrl(next);
                    setSelectedId(null);
                    setFocusedFallback(null);
                    setAreaLabel(null);
                    setSearchCenter(coords);
                  }}
                  className="text-[11px] font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2 hover:text-espresso"
                >
                  Back to my GPS
                </button>
              )}
              <span className="hidden text-espresso/20 sm:inline">·</span>
              <span className="text-[11px] font-medium text-espresso/55">
                Within
              </span>
              <div
                className="flex flex-wrap gap-1"
                role="group"
                aria-label="Search radius"
              >
                {RADIUS_OPTIONS.map((km) => (
                  <button
                    key={km}
                    type="button"
                    aria-pressed={radiusKm === km}
                    onClick={() => setRadiusKm(km)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${radiusKm === km
                      ? "bg-espresso text-cream"
                      : "bg-stone-100 text-espresso/60 hover:bg-stone-200 hover:text-espresso"
                      }`}
                  >
                    {km} km
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={radiusKm === null}
                  onClick={() => setRadiusKm(null)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${radiusKm === null
                    ? "bg-espresso text-cream"
                    : "bg-stone-100 text-espresso/60 hover:bg-stone-200 hover:text-espresso"
                    }`}
                >
                  Any
                </button>
              </div>
              <span className="hidden text-espresso/20 sm:inline">·</span>
              <button
                type="button"
                aria-pressed={showNearby}
                onClick={() => setShowNearby((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${showNearby
                  ? "bg-amber-100 text-amber-900"
                  : "bg-stone-100 text-espresso/60 hover:bg-stone-200 hover:text-espresso"
                  }`}
              >
                {nearbyLoading && <Loader2 className="size-3 animate-spin" />}
                OpenStreetMap spots
                {showNearby && !nearbyLoading && ` (${visibleNearby.length})`}
              </button>
              <button
                type="button"
                onClick={() => setLocationPromptOpen(true)}
                className="inline-flex items-center rounded-full border border-espresso/12 bg-white px-2.5 py-1 text-[11px] font-semibold text-espresso/70 transition hover:border-espresso/25 hover:text-espresso"
              >
                Change location
              </button>
              <button
                type="button"
                onClick={clearLocation}
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-espresso/50 transition hover:text-espresso"
              >
                <X className="size-3" />
                {coords ? "Clear location" : "Clear area"}
              </button>
            </div>
          )}

          {(cafes.length > 0 || hasArea) && (
            <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
              {visibleFilters.map((filter) => {
                const active = filters[filter.key];
                return (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => toggleFilter(filter.key)}
                    aria-pressed={active}
                    className={`inline-flex shrink-0 items-center rounded-full border px-3 py-2 text-xs font-semibold transition ${active
                      ? "border-espresso bg-espresso text-cream"
                      : "border-espresso/15 bg-white/75 text-espresso/70 hover:border-espresso/30 hover:text-espresso"
                      }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {showExplorerWorkspace && (
      <section className="mx-auto w-full max-w-6xl px-4 py-5 sm:py-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
              {!hasArea
                ? "Explore nearby"
                : areaLabel
                  ? areaLabel
                  : isCustomArea || !coords
                    ? "Map search area"
                    : "Near your location"}
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">
              {!hasArea && cafes.length === 0
                ? "Discover cafes around you"
                : hasArea && nearbyLoading && totalMapPins === 0
                  ? "Finding cafes nearby…"
                  : hasArea
                    ? `${totalMapPins} nearby ${totalMapPins === 1 ? "cafe" : "cafes"}`
                    : `${filtered.length} ${filtered.length === 1 ? "cafe" : "cafes"}`}
            </h2>
            <p className="mt-1 text-sm text-espresso/65">
              {!hasArea && cafes.length === 0
                ? "Share your location, pick an area above, or drag the map to explore."
                : hasArea && hasWorkAttributeFilter && showNearby
                  ? "Work-attribute filters hide OpenStreetMap spots."
                  : hasArea && totalMapPins > 0
                    ? "Select any pin or cafe card for directions and opening hours."
                    : "Live cafe hours, directions, and local details."}
            </p>
          </div>

          {(cafes.length > 0 || hasArea) && (
            <div className="flex items-center gap-2">
              {(activeFilterCount > 0 || (hasArea && radiusKm !== null)) && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-xs font-semibold text-caramel transition hover:text-espresso"
                >
                  Reset filters
                </button>
              )}
              <label htmlFor="sort" className="sr-only">
                Sort cafes
              </label>
              <div className="relative">
                <ArrowDownWideNarrow className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-espresso/40" />
                <select
                  id="sort"
                  value={effectiveSort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                  className="h-10 appearance-none rounded-lg border border-espresso/15 bg-white pl-9 pr-8 text-xs font-semibold text-espresso/75 outline-none transition focus:border-caramel/60 focus:ring-4 focus:ring-caramel/10"
                >
                  {hasArea && <option value="distance">Distance</option>}
                  {cafes.length > 0 && (
                    <>
                      <option value="work">Work score</option>
                      <option value="price">Lowest 3-hr cost</option>
                    </>
                  )}
                </select>
              </div>
            </div>
          )}
        </div>

        {nearbyError && hasArea && showNearby && (
          <p
            className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
            role="status"
          >
            {nearbyError}
          </p>
        )}

        <div className="mt-5 grid gap-6 lg:grid-cols-[350px_minmax(0,1fr)]">
          <div className="order-2 space-y-6 lg:order-1">
            {filtered.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {filtered.map((cafe) => (
                  <CafeCard
                    key={cafe.id}
                    cafe={cafe}
                    openNow={now ? isOpenNow(cafe, now) : null}
                    distance={distances?.get(cafe.id) ?? null}
                  />
                ))}
              </div>
            ) : !hasArea || (!nearbyLoading && visibleNearby.length === 0) ? (
              <div className="rounded-2xl border border-espresso/12 bg-white/80 p-6 text-center shadow-sm sm:p-8">
                <h3 className="font-display text-xl font-semibold">
                  {cafes.length === 0 && !hasArea
                    ? "Start with your location or an area"
                    : "No cafes match yet"}
                </h3>
                <p className="mx-auto mt-1.5 max-w-sm text-sm text-espresso/65">
                  {cafes.length === 0 && !hasArea
                    ? "Allow location to find coffee shops nearby, pick a quick city hub, or drag the map to search anywhere."
                    : hasArea && radiusKm !== null
                      ? `No cafes found within ${radiusKm} km. Try a wider radius or remove a filter.`
                      : "Try removing a filter or searching a different area."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {cafes.length === 0 && !hasArea ? (
                    <>
                      <button
                        type="button"
                        onClick={() => requestGeolocation(true)}
                        className="inline-flex h-10 items-center rounded-lg bg-espresso px-4 text-sm font-semibold text-cream transition hover:bg-espresso/90"
                      >
                        Find cafes near me
                      </button>
                      <button
                        type="button"
                        onClick={() => selectAreaPreset(STARTER_AREAS[0])}
                        className="inline-flex h-10 items-center rounded-lg border border-espresso/15 bg-white px-4 text-sm font-semibold text-espresso transition hover:border-espresso/30"
                      >
                        Try {STARTER_AREAS[0].name}
                      </button>
                      <Link
                        href="/suggest"
                        className="inline-flex h-10 items-center rounded-lg border border-espresso/15 bg-white px-4 text-sm font-semibold text-espresso/80 transition hover:border-espresso/30 hover:text-espresso"
                      >
                        Suggest a cafe
                      </Link>
                    </>
                  ) : (
                    <>
                      {hasArea && radiusKm !== null && (
                        <button
                          type="button"
                          onClick={() => setRadiusKm(null)}
                          className="inline-flex h-10 items-center rounded-lg border border-espresso/15 bg-white px-4 text-sm font-semibold text-espresso transition hover:border-espresso/30"
                        >
                          Show any distance
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={clearAll}
                        className="inline-flex h-10 items-center rounded-lg bg-espresso px-4 text-sm font-semibold text-cream transition hover:bg-espresso/90"
                      >
                        Clear all filters
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : nearbyLoading ? (
              <div className="rounded-2xl border border-espresso/10 bg-white/70 p-8 text-center">
                <Loader2 className="mx-auto size-6 animate-spin text-caramel" />
                <p className="mt-2 text-sm font-medium text-espresso/75">
                  Looking up nearby cafes on OpenStreetMap…
                </p>
              </div>
            ) : null}

            {areaCenter && visibleNearby.length > 0 && (
              <section aria-labelledby="nearby-osm-heading">
                <h3
                  id="nearby-osm-heading"
                  className={
                    filtered.length > 0
                      ? "mb-3 font-display text-lg font-semibold"
                      : "sr-only"
                  }
                >
                  Nearby cafes ({visibleNearby.length})
                </h3>
                {cafes.length > 0 && radiusKm !== null && (
                  <div className="mb-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setRadiusKm(null)}
                      className="text-xs font-semibold text-caramel underline decoration-caramel/30 underline-offset-2 hover:text-espresso"
                    >
                      Show all listings
                    </button>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  {visibleNearby.map((cafe) => {
                    const dist = distanceKm(coords ?? areaCenter, cafe);
                    const openStatus = getOsmOpenStatus(cafe.openingHours, now);
                    const isSelected = (hoveredId ?? selectedId) === cafe.id;
                    return (
                      <article
                        key={cafe.id}
                        onClick={() => selectNearbyCafe(cafe.id)}
                        onMouseEnter={() => setHoveredId(cafe.id)}
                        onMouseLeave={() =>
                          setHoveredId((cur) => (cur === cafe.id ? null : cur))
                        }
                        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border bg-white p-4 transition ${isSelected
                          ? "border-caramel ring-2 ring-caramel/20"
                          : "border-espresso/10 hover:border-espresso/25"
                          }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-medium tabular-nums text-espresso/65">
                              {formatDistance(dist)}
                            </span>
                          </div>
                          <h4 className="mt-2 font-display text-base font-bold leading-snug text-espresso">
                            {cafe.name}
                          </h4>
                          <p className="mt-1 text-xs text-espresso/65">
                            {cafe.address}
                            {cafe.city ? `, ${cafe.city}` : ""}
                          </p>
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <OsmStatusBadge status={openStatus} />
                            {cafe.openingHours && (
                              <span className="text-[11px] text-espresso/60">
                                {cafe.openingHours}
                              </span>
                            )}
                          </div>
                          {(cafe.wifiTag || cafe.cuisine.length > 0) && (
                            <p className="mt-1.5 text-[11px] text-espresso/60">
                              {[
                                cafe.wifiTag,
                                cafe.cuisine.slice(0, 2).join(", "),
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        </div>

                        <div className="mt-3.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              selectNearbyCafe(cafe.id);
                            }}
                            className={`inline-flex h-9 flex-1 items-center justify-center rounded-xl border px-3 text-xs font-semibold transition ${isSelected
                              ? "border-espresso bg-espresso text-cream"
                              : "border-espresso/10 bg-espresso/[0.06] text-espresso group-hover:border-espresso group-hover:bg-espresso group-hover:text-cream"
                              }`}
                          >
                            Route &amp; info
                          </button>
                          <Link
                            href={buildSuggestUrlFromNearby(cafe)}
                            onClick={(event) => event.stopPropagation()}
                            aria-label={`Add cafe details for ${cafe.name}`}
                            className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso/80 transition hover:border-caramel/40 hover:bg-amber-50/60 hover:text-caramel-ink"
                          >
                            Add details
                          </Link>
                          <SaveCafeButton
                            cafe={toSavedFromNearby(cafe)}
                            variant="icon"
                          />
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          <aside className="order-1 lg:order-2">
            <div className="lg:sticky lg:top-20">
              <div className="overflow-hidden rounded-2xl border border-espresso/10 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-espresso/10 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold">
                      {hasArea || totalMapPins > 0 ? "Map view" : "Live cafe map"}
                    </p>
                    <p className="text-[11px] text-espresso/65">
                      {!hasArea && totalMapPins === 0
                        ? "Drag anywhere & tap Search this area, or share location"
                        : `${totalMapPins} ${totalMapPins === 1 ? "pin" : "pins"} · tap a pin for route & details`}
                    </p>
                  </div>
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-semibold text-espresso/65">
                    {hasArea
                      ? radiusKm !== null
                        ? `${radiusKm} km`
                        : "Any km"
                      : "Philippines"}
                  </span>
                </div>
                <div className="h-[380px] sm:h-[460px] lg:h-[calc(100vh-15.5rem)] lg:min-h-[480px] lg:max-h-[600px]">
                  <CafeMap
                    cafes={filtered}
                    nearbyCafes={visibleNearby}
                    selectedId={hoveredId ?? selectedId}
                    onSelect={handleMapSelect}
                    userLocation={coords}
                    searchCenter={areaCenter}
                    onSearchArea={handleSearchArea}
                  />
                </div>
                {hasArea && filtered.length > 0 && visibleNearby.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-espresso/10 bg-stone-50/70 px-4 py-2 text-[11px] text-espresso/70">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block size-2.5 rounded-full bg-espresso" />
                      Work-rated listing
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block size-2.5 rounded-full border border-stone-500 bg-cream" />
                      OpenStreetMap
                    </span>
                  </div>
                )}
              </div>
              <p className="mt-1.5 text-[10px] text-espresso/50">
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
              </p>
              {hasSampleData && (
                <p className="mt-3 text-[11px] leading-4 text-espresso/65">
                  Sample data for the walking skeleton. Verify hours and prices
                  before visiting.
                </p>
              )}
            </div>
          </aside>
        </div>
      </section>
      )}
    </>
  );
}
