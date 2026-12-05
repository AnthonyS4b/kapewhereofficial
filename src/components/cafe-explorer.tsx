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
  Coffee,
  Info,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Plus,
  Search,
  X,
} from "lucide-react";
import { CafeCard } from "@/components/cafe-card";
import DitherBackground from "@/components/dither-background";
import LocationPromptModal from "@/components/location-prompt-modal";
import NearbyCafeDetail, {
  type OpenAlternativeCafe,
} from "@/components/nearby-cafe-detail";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import { SaveCafeButton } from "@/components/save-cafe-button";
import { trackAnalyticsEvent } from "@/lib/analytics-client";
import { findPresetArea, STARTER_AREAS, type AreaPreset } from "@/lib/areas";
import {
  distanceKm,
  estimateStay,
  formatDistance,
  getWorkScore,
  hoursLabel,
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
    <div className="grid h-full place-items-center bg-[#e9e3d8] text-sm text-espresso/65 dark:bg-[#191410] dark:text-[#b8a998]">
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
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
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
        const insecureContext =
          typeof window !== "undefined" && !window.isSecureContext;
        const message = insecureContext
          ? "Location access requires HTTPS on mobile browsers. Pick an area below or drag the map instead."
          : error.code === error.PERMISSION_DENIED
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
      trackAnalyticsEvent({
        eventType: "location_search",
        searchQuery: preset.name,
        locationLabel: preset.name,
        lat: preset.lat,
        lng: preset.lng,
      });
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

  const areaTitle = !hasArea
    ? "Philippines"
    : areaLabel
      ? areaLabel
      : isCustomArea || !coords
        ? "Map search area"
        : "Near your location";

  const openAlternatives: OpenAlternativeCafe[] = useMemo(() => {
    if (!areaCenter || !selectedNearby || !now) return [];

    const candidates: OpenAlternativeCafe[] = [];

    for (const cafe of filtered) {
      if (isOpenNow(cafe, now)) {
        candidates.push({
          id: cafe.id,
          kind: "curated",
          slug: cafe.slug,
          name: cafe.name,
          address: cafe.address,
          distanceKm: distanceKm(selectedNearby, cafe),
          hoursSummary: hoursLabel(cafe),
        });
      }
    }

    for (const spot of visibleNearby) {
      if (spot.id === selectedNearby.id) continue;
      const status = getOsmOpenStatus(spot.openingHours, now);
      if (status?.state === "open") {
        candidates.push({
          id: spot.id,
          kind: "osm",
          name: spot.name,
          address: spot.address,
          distanceKm: distanceKm(selectedNearby, spot),
          hoursSummary: status.label ?? null,
        });
      }
    }

    return candidates
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 3);
  }, [areaCenter, filtered, now, selectedNearby, visibleNearby]);

  if (areaCenter && selectedNearby) {
    return (
      <NearbyCafeDetail
        cafe={selectedNearby}
        userLocation={coords}
        distanceOrigin={coords ?? areaCenter}
        totalCount={filtered.length + visibleNearby.length}
        radiusKm={radiusKm}
        areaTitle={areaTitle}
        openAlternatives={openAlternatives}
        now={now}
        onClose={closeFocusedNearby}
        onSelectAlternative={selectNearbyCafe}
      />
    );
  }

  const visibleFilters =
    cafes.length > 0
      ? FILTERS
      : FILTERS.filter((filter) => filter.key === "openNow");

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

      {/* Explorer Command Bar */}
      <section className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/90 dark:border-white/12 dark:bg-[#191410]/90">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto w-full max-w-6xl px-4 py-4 sm:py-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-1 flex-col gap-2 sm:flex-row lg:max-w-2xl"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-espresso/45 dark:text-[#b8a998]" />
                <input
                  value={query}
                  onChange={(event) => {
                    setAreaSearchError(null);
                    updateQuery(event.target.value);
                  }}
                  placeholder={
                    hasArea
                      ? "Filter cafes or jump to another city"
                      : "Search a city, district, or cafe (e.g. Makati, Cebu)"
                  }
                  aria-label="Search cafes or areas"
                  className="h-10 w-full rounded-lg border border-espresso/20 bg-white pl-10 pr-20 text-sm text-espresso shadow-[0_1px_0_rgba(35,26,18,0.04)] outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 dark:focus:border-amber-400 dark:focus:ring-amber-400/20"
                />
                <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setAreaSearchError(null);
                        updateQuery("");
                      }}
                      aria-label="Clear search"
                      className="grid size-7 place-items-center rounded-md text-espresso/45 transition hover:bg-espresso/5 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                  {query.trim().length >= 2 && (
                    <button
                      type="submit"
                      disabled={areaSearching}
                      aria-label="Search area"
                      className="inline-flex h-7 items-center gap-1 rounded-md bg-espresso px-2.5 text-[11px] font-semibold text-cream transition hover:bg-espresso/90 disabled:opacity-60 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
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
                className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-70 ${
                  coords
                    ? "border border-espresso/20 bg-white text-espresso hover:border-espresso/40 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30"
                    : "bg-espresso text-cream hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
                }`}
              >
                <LocateFixed
                  aria-hidden="true"
                  className={`size-3.5 ${coords ? "text-caramel dark:text-amber-400" : "text-amber-300 dark:text-[#14100d]"} ${locating ? "animate-pulse" : ""}`}
                />
                {locating
                  ? "Locating…"
                  : coords
                    ? "Update GPS"
                    : "Use my location"}
              </button>
            </form>

            {/* Quick Area Hubs (when no area is locked yet) OR Active Area Controls */}
            {!hasArea ? (
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:justify-end">
                {STARTER_AREAS.map((area) => (
                  <button
                    key={area.name}
                    type="button"
                    onClick={() => selectAreaPreset(area)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-espresso/15 bg-white/85 px-2.5 py-1.5 text-xs font-medium text-espresso/80 transition hover:border-caramel/50 hover:bg-white hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6]/85 dark:hover:border-amber-400/50 dark:hover:bg-[#251d17]"
                  >
                    <MapPin className="size-3 text-caramel dark:text-amber-400" />
                    {area.name}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-lg border border-espresso/15 bg-white px-2.5 py-1.5 text-xs dark:border-white/14 dark:bg-[#1c1612]">
                  <span
                    className={`size-1.5 rounded-full ${
                      isCustomArea || !coords ? "bg-caramel dark:bg-amber-400" : "bg-emerald-600 dark:bg-emerald-400"
                    }`}
                  />
                  <span className="max-w-[160px] truncate font-semibold text-espresso dark:text-[#f5efe6]">
                    {areaTitle}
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
                      className="border-l border-espresso/15 pl-2 text-[11px] font-semibold text-caramel-ink hover:text-espresso dark:border-white/15 dark:text-amber-400 dark:hover:text-amber-300"
                    >
                      GPS
                    </button>
                  )}
                </div>

                {/* Segmented Radius Control */}
                <div
                  className="inline-flex items-center rounded-lg border border-espresso/15 bg-white p-0.5 dark:border-white/14 dark:bg-[#1c1612]"
                  role="group"
                  aria-label="Search radius"
                >
                  {RADIUS_OPTIONS.map((km) => (
                    <button
                      key={km}
                      type="button"
                      aria-pressed={radiusKm === km}
                      onClick={() => setRadiusKm(km)}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                        radiusKm === km
                          ? "bg-espresso text-cream dark:bg-amber-400 dark:text-[#14100d]"
                          : "text-espresso/65 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                      }`}
                    >
                      {km}k
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={radiusKm === null}
                    onClick={() => setRadiusKm(null)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                      radiusKm === null
                        ? "bg-espresso text-cream dark:bg-amber-400 dark:text-[#14100d]"
                        : "text-espresso/65 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                    }`}
                  >
                    Any
                  </button>
                </div>

                <button
                  type="button"
                  aria-pressed={showNearby}
                  onClick={() => setShowNearby((prev) => !prev)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition sm:h-8 ${
                    showNearby
                      ? "border-amber-300/80 bg-amber-50 text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/60 dark:text-amber-200"
                      : "border-espresso/15 bg-white text-espresso/65 hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                  }`}
                >
                  {nearbyLoading && <Loader2 className="size-3 animate-spin" />}
                  OSM
                  {showNearby && !nearbyLoading && ` (${visibleNearby.length})`}
                </button>

                <button
                  type="button"
                  onClick={() => setLocationPromptOpen(true)}
                  title="Change area"
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-espresso/15 bg-white px-2.5 text-[11px] font-semibold text-espresso/75 transition hover:border-espresso/30 hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30 sm:h-8"
                >
                  <Navigation className="size-3 text-caramel dark:text-amber-400" />
                  Area
                </button>

                <button
                  type="button"
                  onClick={clearLocation}
                  aria-label={coords ? "Clear location" : "Clear area"}
                  title={coords ? "Clear location" : "Clear area"}
                  className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-espresso/55 transition hover:bg-espresso/5 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6] sm:h-8"
                >
                  <X className="size-3.5" />
                  Clear
                </button>
              </div>
            )}
          </div>

          {(geoError || areaSearchError) && (
            <p
              className="mt-2.5 flex items-start gap-1.5 text-xs text-amber-900 dark:text-amber-300"
              role="alert"
            >
              <LocateFixed className="mt-0.5 size-3.5 shrink-0 text-caramel dark:text-amber-400" />
              {areaSearchError ?? geoError}
            </p>
          )}

          {!geoError && permissionState === "denied" && !hasArea && (
            <div
              className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300/60 bg-amber-50/90 px-3 py-2 text-xs dark:border-amber-700/50 dark:bg-amber-950/40"
              role="status"
            >
              <div className="flex items-center gap-2 text-espresso/80 dark:text-amber-200">
                <Info className="size-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                <span>
                  Location access is off in your browser. Pick a district above
                  or drag the map to search.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLocationPromptOpen(true)}
                className="font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2 hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
              >
                Location options
              </button>
            </div>
          )}

          {/* Filter & Sort Row */}
          <div className="mt-3 flex flex-col gap-2.5 border-t border-espresso/10 pt-3 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
              {visibleFilters.map((filter) => {
                const active = filters[filter.key];
                return (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => toggleFilter(filter.key)}
                    aria-pressed={active}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition sm:py-1.5 ${
                      active
                        ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                        : "border-espresso/14 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#b8a998] dark:hover:border-white/30 dark:hover:text-[#f5efe6]"
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}

              {(activeFilterCount > 0 || (hasArea && radiusKm !== null)) && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="shrink-0 px-2 text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                >
                  Reset
                </button>
              )}
            </div>

            {(cafes.length > 0 || hasArea) && (
              <div className="flex shrink-0 items-center gap-2">
                <label htmlFor="sort" className="sr-only">
                  Sort cafes
                </label>
                <div className="relative w-full sm:w-auto">
                  <ArrowDownWideNarrow className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-espresso/45 dark:text-[#b8a998]" />
                  <select
                    id="sort"
                    value={effectiveSort}
                    onChange={(event) => setSort(event.target.value as SortKey)}
                    className="h-9 w-full appearance-none rounded-lg border border-espresso/18 bg-white pl-8 pr-7 text-xs font-semibold text-espresso/80 outline-none transition focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:focus:border-amber-400 dark:focus:ring-amber-400/20 sm:h-8 sm:w-auto"
                  >
                    {hasArea && <option value="distance">Nearest first</option>}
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
        </div>
      </section>

      {/* Main Split Map + Results Workspace */}
      <section className="mx-auto w-full max-w-6xl px-4 py-4 sm:py-6">
        {nearbyError && hasArea && showNearby && (
          <p
            className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
            role="status"
          >
            <Info className="size-4 shrink-0 text-amber-700" />
            {nearbyError}
          </p>
        )}

        {/* Mobile Map / List View Switcher */}
        <div
          role="tablist"
          aria-label="Explore view mode"
          className="mb-4 grid grid-cols-2 rounded-xl border border-espresso/15 bg-[#f5efe6] p-1 dark:border-white/14 dark:bg-[#191410] lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileView === "map"}
            onClick={() => setMobileView("map")}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition touch-manipulation ${
              mobileView === "map"
                ? "bg-white text-espresso shadow-xs dark:bg-[#251d17] dark:text-[#f5efe6]"
                : "text-espresso/65 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
            }`}
          >
            <MapIcon className="size-3.5 text-caramel dark:text-amber-400" aria-hidden="true" />
            Map
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileView === "list"}
            onClick={() => setMobileView("list")}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition touch-manipulation ${
              mobileView === "list"
                ? "bg-white text-espresso shadow-xs dark:bg-[#251d17] dark:text-[#f5efe6]"
                : "text-espresso/65 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
            }`}
          >
            <List className="size-3.5 text-caramel dark:text-amber-400" aria-hidden="true" />
            List ({totalMapPins > 0 ? totalMapPins : filtered.length})
          </button>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
          <div
            id="explorer-results"
            className={`order-2 min-w-0 scroll-mt-20 space-y-4 lg:order-1 ${
              mobileView === "list" ? "block" : "hidden lg:block"
            }`}
          >
            {/* Compact List Header */}
            <div className="flex items-baseline justify-between gap-2 border-b border-espresso/12 pb-3 dark:border-white/12">
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-espresso dark:text-[#f5efe6] sm:text-2xl">
                  {!hasArea && cafes.length === 0
                    ? "Discover cafes on the map"
                    : hasArea && nearbyLoading && totalMapPins === 0
                      ? "Scanning nearby cafes…"
                      : hasArea
                        ? `${totalMapPins} ${totalMapPins === 1 ? "cafe" : "cafes"} in ${areaTitle}`
                        : `${filtered.length} ${filtered.length === 1 ? "cafe" : "cafes"}`}
                </h1>
                <p className="mt-0.5 text-xs text-espresso/65 dark:text-[#b8a998]">
                  {!hasArea && cafes.length === 0
                    ? "Pick a district above, allow GPS, or drag the map and tap Search this area."
                    : hasArea && hasWorkAttributeFilter && showNearby
                      ? "Work-attribute filters only apply to work-rated listings."
                      : hasArea && totalMapPins > 0
                        ? "Select a spot or map pin for routes and hours."
                        : "Live opening hours, routes, and cafe details."}
                </p>
              </div>
            </div>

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
              <div className="rounded-xl border border-espresso/15 bg-white p-6 text-center dark:border-white/14 dark:bg-[#1c1612]">
                <div className="mx-auto grid size-10 place-items-center rounded-lg bg-[#f3ede2] text-caramel dark:bg-[#251d17] dark:text-amber-400">
                  <Coffee className="size-5" aria-hidden="true" />
                </div>
                <h2 className="mt-3 font-display text-lg font-bold text-espresso dark:text-[#f5efe6]">
                  {cafes.length === 0 && !hasArea
                    ? "No area selected yet"
                    : "No cafes match these filters"}
                </h2>
                <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                  {cafes.length === 0 && !hasArea
                    ? "Share GPS, pick a district in the bar above, or pan the map and tap Search this area."
                    : hasArea && radiusKm !== null
                      ? `Nothing found within ${radiusKm} km. Try expanding the radius or clearing filters.`
                      : "Try removing a filter or searching another district."}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {cafes.length === 0 && !hasArea ? (
                    <>
                      <button
                        type="button"
                        onClick={() => requestGeolocation(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-espresso px-3.5 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
                      >
                        <LocateFixed className="size-3.5 text-amber-300 dark:text-[#14100d]" />
                        Use my location
                      </button>
                      <button
                        type="button"
                        onClick={() => selectAreaPreset(STARTER_AREAS[0])}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/35 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
                      >
                        <MapPin className="size-3.5 text-caramel dark:text-amber-400" />
                        Try {STARTER_AREAS[0].name}
                      </button>
                      <Link
                        href="/cafes"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso/80 transition hover:border-espresso/35 hover:text-espresso dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
                      >
                        Browse all cafes
                      </Link>
                    </>
                  ) : (
                    <>
                      {hasArea && radiusKm !== null && (
                        <button
                          type="button"
                          onClick={() => setRadiusKm(null)}
                          className="inline-flex h-9 items-center rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/35 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
                        >
                          Show any distance
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={clearAll}
                        className="inline-flex h-9 items-center rounded-lg bg-espresso px-3.5 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
                      >
                        Clear filters
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : nearbyLoading ? (
              <div className="rounded-xl border border-espresso/15 bg-white p-8 text-center dark:border-white/14 dark:bg-[#1c1612]">
                <Loader2 className="mx-auto size-5 animate-spin text-caramel dark:text-amber-400" />
                <p className="mt-2 text-xs font-medium text-espresso/75 dark:text-[#b8a998]">
                  Loading nearby coffee shops from OpenStreetMap…
                </p>
              </div>
            ) : null}

            {areaCenter && visibleNearby.length > 0 && (
              <section aria-labelledby="nearby-osm-heading">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <h2
                    id="nearby-osm-heading"
                    className={
                      filtered.length > 0
                        ? "font-display text-base font-bold text-espresso dark:text-[#f5efe6]"
                        : "sr-only"
                    }
                  >
                    OpenStreetMap spots ({visibleNearby.length})
                  </h2>
                  {cafes.length > 0 && radiusKm !== null && (
                    <button
                      type="button"
                      onClick={() => setRadiusKm(null)}
                      className="text-xs font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2 hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                    >
                      Show all distances
                    </button>
                  )}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                  {visibleNearby.map((cafe) => {
                    const dist = distanceKm(coords ?? areaCenter, cafe);
                    const openStatus = getOsmOpenStatus(cafe.openingHours, now);
                    const isSelected = (hoveredId ?? selectedId) === cafe.id;
                    const extraTags = [
                      cafe.wifiTag,
                      ...cafe.cuisine.slice(0, 2),
                    ].filter(Boolean);
                    return (
                      <article
                        key={cafe.id}
                        onClick={() => selectNearbyCafe(cafe.id)}
                        onPointerEnter={(event) => {
                          if (event.pointerType === "mouse") {
                            setHoveredId(cafe.id);
                          }
                        }}
                        onPointerLeave={(event) => {
                          if (event.pointerType === "mouse") {
                            setHoveredId((cur) =>
                              cur === cafe.id ? null : cur,
                            );
                          }
                        }}
                        className={`group flex cursor-pointer flex-col justify-between rounded-xl border bg-white p-3.5 transition dark:bg-[#1c1612] ${
                          isSelected
                            ? "border-caramel ring-2 ring-caramel/20 dark:border-amber-400 dark:ring-amber-400/25"
                            : "border-espresso/14 hover:border-espresso/30 dark:border-white/12 dark:hover:border-white/28"
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate font-display text-base font-bold leading-snug text-espresso group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400">
                                {cafe.name}
                              </h3>
                              <p className="mt-0.5 truncate text-xs text-espresso/65 dark:text-[#b8a998]">
                                {cafe.address}
                                {cafe.city ? `, ${cafe.city}` : ""}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <span className="font-mono text-[11px] font-medium tabular-nums text-espresso/65 dark:text-[#b8a998]">
                                {formatDistance(dist)}
                              </span>
                              <SaveCafeButton
                                cafe={toSavedFromNearby(cafe)}
                                variant="icon"
                              />
                            </div>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <OsmStatusBadge status={openStatus} />
                            {cafe.openingHours && (
                              <span className="truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
                                {cafe.openingHours}
                              </span>
                            )}
                          </div>

                          {extraTags.length > 0 && (
                            <p className="mt-1.5 truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
                              {extraTags.join(", ")}
                            </p>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-espresso/10 pt-2 dark:border-white/10">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              selectNearbyCafe(cafe.id);
                            }}
                            className="inline-flex min-h-9 items-center gap-1.5 py-1 text-xs font-semibold text-espresso transition group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400 sm:min-h-0"
                          >
                            <Navigation className="size-3.5 text-caramel dark:text-amber-400" />
                            Route &amp; details
                          </button>
                          <Link
                            href={buildSuggestUrlFromNearby(cafe)}
                            onClick={(event) => event.stopPropagation()}
                            aria-label={`Add cafe details for ${cafe.name}`}
                            className="inline-flex min-h-9 items-center gap-1 py-1 text-xs font-medium text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300 sm:min-h-0"
                          >
                            <Plus className="size-3" />
                            Add specs
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          {/* Sticky Live Map Plate */}
          <aside
            className={`order-1 min-w-0 lg:order-2 ${
              mobileView === "map" ? "block" : "hidden lg:block"
            }`}
          >
            <div className="lg:sticky lg:top-20">
              <div className="overflow-hidden rounded-xl border border-espresso/18 bg-white shadow-[0_10px_24px_-12px_rgba(35,26,18,0.16)] dark:border-white/14 dark:bg-[#1c1612] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:shadow-[5px_5px_0_0_rgba(35,26,18,0.08)]">
                <div className="flex items-center justify-between gap-3 border-b border-espresso/12 bg-[#f5efe6] px-4 py-2.5 dark:border-white/12 dark:bg-[#191410]">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                      {hasArea || totalMapPins > 0
                        ? `Live map (${totalMapPins} ${totalMapPins === 1 ? "pin" : "pins"})`
                        : "Live Philippine cafe map"}
                    </p>
                    <p className="truncate text-[11px] text-espresso/65 dark:text-[#b8a998]">
                      {!hasArea && totalMapPins === 0
                        ? "Drag anywhere and select Search this area"
                        : "Select any pin for walking route and hours"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-md border border-espresso/15 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-espresso/75 dark:border-white/14 dark:bg-[#251d17] dark:text-[#f5efe6]">
                      {hasArea
                        ? radiusKm !== null
                          ? `${radiusKm} km`
                          : "Any km"
                        : "PH"}
                    </span>
                  </div>
                </div>

                <div className="h-[calc(100dvh-21rem)] min-h-[340px] max-h-[540px] sm:h-[440px] lg:h-[calc(100vh-13.5rem)] lg:min-h-[500px] lg:max-h-[640px]">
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
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-espresso/12 bg-[#faf7f2] px-4 py-2 text-[11px] text-espresso/75 dark:border-white/12 dark:bg-[#191410] dark:text-[#b8a998]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="inline-block size-2.5 rounded-full bg-espresso dark:bg-amber-400" />
                      Work-rated listing
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="inline-block size-2.5 rounded-full border border-stone-500 bg-cream" />
                      OpenStreetMap
                    </span>
                  </div>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-espresso/55 dark:text-[#b8a998]/80">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="https://openfreemap.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-espresso hover:underline dark:hover:text-[#f5efe6]"
                  >
                    OpenFreeMap
                  </a>
                  <a
                    href="https://www.openmaptiles.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-espresso hover:underline dark:hover:text-[#f5efe6]"
                  >
                    © OpenMapTiles
                  </a>
                  <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-espresso hover:underline dark:hover:text-[#f5efe6]"
                  >
                    © OpenStreetMap contributors
                  </a>
                </div>
                {hasSampleData && (
                  <span className="flex items-center gap-1 text-[11px] text-espresso/65 dark:text-[#b8a998]">
                    <Info className="size-3 shrink-0" />
                    Sample listings shown; verify hours before visiting.
                  </span>
                )}
              </div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
