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
  ChevronDown,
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
  SlidersHorizontal,
  X,
} from "lucide-react";
import { CafeCard } from "@/components/cafe-card";
import DitherBackground from "@/components/dither-background";
import { LocalWeatherWidget } from "@/components/local-weather-widget";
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
  hasValidCoordinates,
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
  hasOsmWifi,
  isSameCafeSpot,
  normalizeCafeNameForMatch,
  readFocusedNearbyCafe,
  type NearbyCafe,
  type OsmOpenStatus,
} from "@/lib/nearby";
import {
  findSavedCafeById,
  savedCafeToFallbackNearby,
  toSavedFromCurated,
  toSavedFromNearby,
  type SavedCafe,
} from "@/lib/saved-cafes";
import { rankSimilarCafes, type SimilarCafeItem } from "@/lib/similar-cafes";

const PEEK_STATUS_TEXT: Record<OsmOpenStatus["state"], string> = {
  open: "text-emerald-700 dark:text-emerald-400",
  closed: "text-rose-600 dark:text-rose-400",
  unavailable: "text-espresso/60 dark:text-[#9c8f80]",
  unknown: "text-amber-700 dark:text-amber-400",
};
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

function parseRadiusParam(raw: string | null): number | null | undefined {
  if (raw === null) return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === "any" || trimmed === "all") return null;
  const parsed = Number(trimmed);
  if (
    parsed === 1 ||
    parsed === 3 ||
    parsed === 5 ||
    parsed === 10
  ) {
    return parsed;
  }
  if (Number.isFinite(parsed) && parsed > 10) return null;
  return undefined;
}

function viewportKmToRadiusBucket(viewportKm: number | undefined): number | null | undefined {
  if (viewportKm === undefined || !Number.isFinite(viewportKm)) return undefined;
  if (viewportKm <= 1.5) return 1;
  if (viewportKm <= 3.5) return 3;
  if (viewportKm <= 6.5) return 5;
  if (viewportKm <= 11.5) return 10;
  return null;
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
  const [mobilePeekId, setMobilePeekId] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  const hasSampleData = useMemo(
    () => cafes.some((cafe) => cafe.isSample),
    [cafes],
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const media = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileFiltersOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileFiltersOpen(false);
    };

    media.addEventListener("change", onChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      media.removeEventListener("change", onChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileFiltersOpen]);

  const areaCenter = searchCenter ?? coords;
  const areaCenterRef = useRef(areaCenter);
  useEffect(() => {
    areaCenterRef.current = areaCenter;
  }, [areaCenter]);
  const hasArea = Boolean(areaCenter);
  const effectiveSort: SortKey =
    cafes.length === 0 && hasArea ? "distance" : sort;
  const isCustomArea = Boolean(
    coords && searchCenter && distanceKm(coords, searchCenter) > 0.5,
  );
  const fetchRadius =
    radiusKm === null ? 15 : radiusKm <= 5 ? 5 : Math.min(15, radiusKm);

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
            error: json.error ?? "Could not load nearby cafes.",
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
          error: "Could not load nearby cafes.",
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
    const map = new Map<string, number>();
    for (const cafe of cafes) {
      if (hasValidCoordinates(cafe.lat, cafe.lng)) {
        map.set(cafe.id, distanceKm(areaCenter, cafe));
      }
    }
    return map;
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

  const hasCuratedOnlyFilter =
    cafes.length > 0 &&
    (filters.outlets ||
      filters.quiet ||
      filters.budget ||
      filters.student);

  const visibleNearby = useMemo(() => {
    if (!areaCenter || !showNearby || hasCuratedOnlyFilter) return [];

    const needle = query.trim().toLowerCase();
    const sortOrigin = coords ?? areaCenter;

    const mergedPool: NearbyCafe[] = [...nearbyCafes];
    if (
      focusedFallback &&
      hasValidCoordinates(focusedFallback.lat, focusedFallback.lng) &&
      !mergedPool.some((spot) => spot.id === focusedFallback.id)
    ) {
      mergedPool.push(focusedFallback);
    }

    const matches = mergedPool.filter((nearby) => {
      if (!hasValidCoordinates(nearby.lat, nearby.lng)) return false;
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
      if (filters.aircon && nearby.aircon !== true) {
        return false;
      }
      if (filters.fastWifi && !hasOsmWifi(nearby.wifiTag)) {
        return false;
      }
      if (needle) {
        const haystack = [
          nearby.name,
          nearby.address,
          nearby.city,
          ...nearby.cuisine,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });

    return matches.sort(
      (a, b) => distanceKm(sortOrigin, a) - distanceKm(sortOrigin, b),
    );
  }, [
    areaCenter,
    cafes,
    coords,
    filters.aircon,
    filters.fastWifi,
    filters.openNow,
    focusedFallback,
    hasCuratedOnlyFilter,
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
    next.delete("radius");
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
    async (
      needle: string,
      signal?: AbortSignal,
      options?: { silentIfLocalMatch?: boolean },
    ) => {
      setAreaSearching(true);
      setAreaSearchError(null);

      try {
        const geocodeParams = new URLSearchParams({ q: needle });
        const bias = areaCenterRef.current;
        if (bias && hasValidCoordinates(bias.lat, bias.lng)) {
          geocodeParams.set("nearLat", bias.lat.toFixed(4));
          geocodeParams.set("nearLng", bias.lng.toFixed(4));
        }

        const response = await fetch(
          `/api/geocode?${geocodeParams.toString()}`,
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
          if (!options?.silentIfLocalMatch) {
            setAreaSearchError(
              json.error ??
                `No area matching "${needle}" was found. Try picking a neighborhood below.`,
            );
          }
          return;
        }

        const label = json.label ?? needle;
        const next = new URLSearchParams(window.location.search);
        next.delete("q");
        next.delete("preset");
        next.delete("radius");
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
        if (!options?.silentIfLocalMatch) {
          setAreaSearchError(
            "Area lookup failed. Pick a neighborhood or drag the map instead.",
          );
        }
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
          next.delete("radius");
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
      const urlRadius = parseRadiusParam(urlParams.get("radius"));

      if (preset) {
        setSearchCenter({ lat: preset.lat, lng: preset.lng });
        setAreaLabel(preset.name);
        setRadiusKm(urlRadius !== undefined ? urlRadius : 5);
        setShowNearby(true);
      } else if (hasUrlCoords) {
        setSearchCenter({ lat: urlLat, lng: urlLng });
        setAreaLabel(urlParams.get("label") || null);
        setRadiusKm(urlRadius !== undefined ? urlRadius : 5);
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
      next.delete("radius");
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

      const normNeedle = normalizeCafeNameForMatch(needle);
      if (normNeedle) {
        const exactCurated = filtered.find(
          (cafe) => normalizeCafeNameForMatch(cafe.name) === normNeedle,
        );
        if (exactCurated) {
          setSelectedId(exactCurated.id);
          return;
        }
        const exactNearby = visibleNearby.find(
          (spot) => normalizeCafeNameForMatch(spot.name) === normNeedle,
        );
        if (exactNearby) {
          setSelectedId(exactNearby.id);
          return;
        }
      }

      await geocodeAndFocusArea(needle, undefined, {
        silentIfLocalMatch: filtered.length + visibleNearby.length > 0,
      });
    },
    [
      filtered,
      geocodeAndFocusArea,
      query,
      selectAreaPreset,
      visibleNearby,
    ],
  );

  const handleSearchArea = useCallback(
    (center: { lat: number; lng: number }, viewportRadiusKm?: number) => {
      const next = new URLSearchParams(window.location.search);
      next.delete("preset");
      next.delete("lat");
      next.delete("lng");
      next.delete("label");
      next.delete("radius");
      clearFocusParams(next);
      writeUrl(next);
      setHoveredId(null);
      setSelectedId(null);
      setFocusedFallback(null);
      setSearchCenter(center);
      setAreaLabel(null);
      setAreaSearchError(null);
      const nextBucket = viewportKmToRadiusBucket(viewportRadiusKm);
      if (nextBucket !== undefined) {
        setRadiusKm(nextBucket);
      } else {
        setRadiusKm((prev) => prev ?? 5);
      }
      setShowNearby(true);
    },
    [],
  );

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
      const urlRadius = parseRadiusParam(urlParams.get("radius"));

      setHoveredId(null);
      setAreaSearchError(null);

      if (preset) {
        setSearchCenter({ lat: preset.lat, lng: preset.lng });
        setAreaLabel(preset.name);
        setRadiusKm((prev) =>
          urlRadius !== undefined ? urlRadius : (prev ?? 5),
        );
        setShowNearby(true);
        setSelectedId(null);
        setFocusedFallback(null);
        return;
      }

      if (hasUrlCoords) {
        setSearchCenter({ lat: urlLat, lng: urlLng });
        setAreaLabel(urlParams.get("label") || null);
        setRadiusKm((prev) =>
          urlRadius !== undefined ? urlRadius : (prev ?? 5),
        );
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

  const mapCafes = useMemo(
    () => filtered.filter((cafe) => hasValidCoordinates(cafe.lat, cafe.lng)),
    [filtered],
  );
  const totalMapPins = mapCafes.length + visibleNearby.length;
  const totalListedCafes = filtered.length + visibleNearby.length;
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
    setMobilePeekId(null);
    setSelectedId(id);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }, []);

  const handleMapSelect = useCallback(
    (id: string) => {
      const isMobileMap =
        typeof window !== "undefined" &&
        window.innerWidth < 1024 &&
        mobileView === "map";
      if (isMobileMap) {
        setMobilePeekId(id);
        if (!id.startsWith("osm:")) {
          setSelectedId(id);
        }
        return;
      }

      if (id.startsWith("osm:")) {
        selectNearbyCafe(id);
      } else {
        setSelectedId(id);
      }
    },
    [mobileView, selectNearbyCafe],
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

    for (const cafe of mapCafes) {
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
  }, [areaCenter, mapCafes, now, selectedNearby, visibleNearby]);

  const similarCafes: SimilarCafeItem[] = useMemo(() => {
    if (!selectedNearby) return [];

    const candidates: SimilarCafeItem[] = [];

    for (const cafe of mapCafes) {
      candidates.push({
        id: cafe.id,
        kind: "curated",
        slug: cafe.slug,
        name: cafe.name,
        area: cafe.neighborhood || cafe.city,
        city: cafe.city,
        distanceKm: hasValidCoordinates(cafe.lat, cafe.lng)
          ? distanceKm(selectedNearby, cafe)
          : null,
        hoursSummary: hoursLabel(cafe),
        openNow: now ? isOpenNow(cafe, now) : null,
        tags: cafe.tags,
        priceBand: cafe.priceBand,
        wifi: cafe.wifiMbps !== null,
      });
    }

    for (const spot of visibleNearby) {
      if (spot.id === selectedNearby.id) continue;
      const status = getOsmOpenStatus(spot.openingHours, now);
      candidates.push({
        id: spot.id,
        kind: "osm",
        name: spot.name,
        area: spot.city || spot.address,
        city: spot.city,
        distanceKm: distanceKm(selectedNearby, spot),
        hoursSummary: status.label,
        openNow: status.state === "open",
        cuisine: spot.cuisine,
        aircon: spot.aircon,
        outdoorSeating: spot.outdoorSeating,
        wifi: spot.wifiTag ? hasOsmWifi(spot.wifiTag) : null,
      });
    }

    return rankSimilarCafes(
      {
        city: selectedNearby.city,
        cuisine: selectedNearby.cuisine,
        aircon: selectedNearby.aircon,
        outdoorSeating: selectedNearby.outdoorSeating,
        wifi: selectedNearby.wifiTag
          ? hasOsmWifi(selectedNearby.wifiTag)
          : null,
      },
      candidates,
      3,
    );
  }, [mapCafes, now, selectedNearby, visibleNearby]);

  const mobilePeekCurated = useMemo(
    () =>
      mobilePeekId && !mobilePeekId.startsWith("osm:")
        ? filtered.find((cafe) => cafe.id === mobilePeekId) ?? null
        : null,
    [filtered, mobilePeekId],
  );

  const mobilePeekNearby = useMemo(
    () =>
      mobilePeekId?.startsWith("osm:")
        ? visibleNearby.find((cafe) => cafe.id === mobilePeekId) ?? null
        : null,
    [mobilePeekId, visibleNearby],
  );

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
        similarCafes={similarCafes}
        now={now}
        onClose={closeFocusedNearby}
        onSelectAlternative={selectNearbyCafe}
      />
    );
  }

  const visibleFilters =
    cafes.length > 0
      ? FILTERS
      : FILTERS.filter(
          (filter) =>
            filter.key === "openNow" ||
            filter.key === "fastWifi" ||
            filter.key === "aircon",
        );

  const mobileAreaLabel =
    areaTitle === "Near your location" ? "Near you" : areaTitle;
  const mobileFilterBadgeCount =
    activeFilterCount +
    (hasArea && radiusKm !== 5 ? 1 : 0) +
    (hasArea && !showNearby ? 1 : 0);
  const singleRowDesktopBar = visibleFilters.length <= 1 && hasArea;

  const sortControl =
    cafes.length > 0 || hasArea ? (
      <div className="flex shrink-0 items-center">
        <label htmlFor="sort" className="sr-only">
          Sort cafes
        </label>
        <div className="relative">
          <ArrowDownWideNarrow
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-espresso/45 dark:text-[#b8a998]"
          />
          <select
            id="sort"
            value={effectiveSort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            className="h-10 appearance-none rounded-xl border border-espresso/16 bg-white pl-8 pr-8 text-xs font-semibold text-espresso/85 outline-none transition hover:border-espresso/30 focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/28 dark:focus:border-amber-400 dark:focus:ring-amber-400/20"
          >
            {hasArea && <option value="distance">Nearest first</option>}
            {cafes.length > 0 && (
              <>
                <option value="work">Work score</option>
                <option value="price">Lowest 3-hr cost</option>
              </>
            )}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-espresso/45 dark:text-[#b8a998]"
          />
        </div>
      </div>
    ) : null;

  function resetToGpsCenter() {
    if (!coords) return;
    const next = new URLSearchParams(window.location.search);
    next.delete("preset");
    next.delete("lat");
    next.delete("lng");
    next.delete("label");
    next.delete("radius");
    clearFocusParams(next);
    writeUrl(next);
    setSelectedId(null);
    setFocusedFallback(null);
    setAreaLabel(null);
    setSearchCenter(coords);
  }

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

      {/* Mobile Filters & Area Sheet */}
      {mobileFiltersOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileFiltersOpen(false)}
            className="fixed inset-0 z-[55] bg-espresso/30 lg:hidden"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filters and map options"
            className="kw-sheet-enter kw-sheet-scroll fixed inset-x-0 bottom-0 z-[60] max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t border-espresso/12 bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-2.5 shadow-[0_-16px_40px_rgba(35,26,18,0.18)] dark:border-white/12 dark:bg-[#191410] dark:text-[#f5efe6] dark:shadow-[0_-16px_40px_rgba(0,0,0,0.55)] lg:hidden"
          >
            <div
              className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-espresso/20 dark:bg-white/25"
              aria-hidden="true"
            />

            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold tracking-tight text-espresso dark:text-[#f5efe6]">
                Filters &amp; map
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="-mr-2 grid size-10 place-items-center rounded-full text-espresso/55 transition hover:bg-espresso/[0.06] hover:text-espresso active:scale-92 dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Area & GPS Control Card */}
            <div className="mt-3 rounded-2xl bg-[#f4efe6] p-3.5 dark:bg-[#231c16]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`size-2 shrink-0 rounded-full ${
                      !hasArea
                        ? "bg-espresso/30 dark:bg-white/30"
                        : isCustomArea || !coords
                          ? "bg-caramel dark:bg-amber-400"
                          : "bg-emerald-500 dark:bg-emerald-400"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate text-sm font-bold text-espresso dark:text-[#f5efe6]">
                    {hasArea ? areaTitle : "No area selected"}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {isCustomArea && coords && (
                    <button
                      type="button"
                      onClick={resetToGpsCenter}
                      className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-caramel-ink shadow-xs dark:bg-[#191410] dark:text-amber-400"
                    >
                      GPS
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileFiltersOpen(false);
                      setLocationPromptOpen(true);
                    }}
                    className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-espresso shadow-xs dark:bg-[#191410] dark:text-[#f5efe6]"
                  >
                    {hasArea ? "Change" : "Choose"}
                  </button>
                  {hasArea && (
                    <button
                      type="button"
                      onClick={clearLocation}
                      className="px-1.5 py-1 text-xs font-semibold text-espresso/60 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Radius Selector */}
            {hasArea && (
              <div className="mt-4">
                <p className="text-xs font-medium text-espresso/55 dark:text-[#b8a998]">
                  Search radius
                </p>
                <div
                  role="group"
                  aria-label="Search radius"
                  className="mt-2 grid grid-cols-5 gap-1 rounded-2xl bg-[#f4efe6] p-1 dark:bg-[#231c16]"
                >
                  {RADIUS_OPTIONS.map((km) => (
                    <button
                      key={km}
                      type="button"
                      aria-pressed={radiusKm === km}
                      onClick={() => setRadiusKm(km)}
                      className={`h-9 rounded-xl text-xs font-semibold transition ${
                        radiusKm === km
                          ? "bg-espresso text-cream shadow-xs dark:bg-amber-400 dark:text-[#14100d]"
                          : "text-espresso/70 dark:text-[#b8a998]"
                      }`}
                    >
                      {km} km
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={radiusKm === null}
                    onClick={() => setRadiusKm(null)}
                    className={`h-9 rounded-xl text-xs font-semibold transition ${
                      radiusKm === null
                        ? "bg-espresso text-cream shadow-xs dark:bg-amber-400 dark:text-[#14100d]"
                        : "text-espresso/70 dark:text-[#b8a998]"
                    }`}
                  >
                    Any
                  </button>
                </div>
              </div>
            )}

            {/* Sort Order */}
            {(cafes.length > 0 || hasArea) && (
              <div className="mt-4">
                <p className="text-xs font-medium text-espresso/55 dark:text-[#b8a998]">
                  Sort results
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {hasArea && (
                    <button
                      type="button"
                      aria-pressed={effectiveSort === "distance"}
                      onClick={() => setSort("distance")}
                      className={`h-9 rounded-full border px-3.5 text-xs font-semibold transition ${
                        effectiveSort === "distance"
                          ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                          : "border-espresso/15 bg-white text-espresso/75 dark:border-white/14 dark:bg-[#231c16] dark:text-[#b8a998]"
                      }`}
                    >
                      Nearest first
                    </button>
                  )}
                  {cafes.length > 0 && (
                    <>
                      <button
                        type="button"
                        aria-pressed={effectiveSort === "work"}
                        onClick={() => setSort("work")}
                        className={`h-9 rounded-full border px-3.5 text-xs font-semibold transition ${
                          effectiveSort === "work"
                            ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                            : "border-espresso/15 bg-white text-espresso/75 dark:border-white/14 dark:bg-[#231c16] dark:text-[#b8a998]"
                        }`}
                      >
                        Work score
                      </button>
                      <button
                        type="button"
                        aria-pressed={effectiveSort === "price"}
                        onClick={() => setSort("price")}
                        className={`h-9 rounded-full border px-3.5 text-xs font-semibold transition ${
                          effectiveSort === "price"
                            ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                            : "border-espresso/15 bg-white text-espresso/75 dark:border-white/14 dark:bg-[#231c16] dark:text-[#b8a998]"
                        }`}
                      >
                        Lowest 3-hr cost
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Nearby Layer Toggle + Quick Filters */}
            <div className="mt-4">
              <p className="text-xs font-medium text-espresso/55 dark:text-[#b8a998]">
                Hours &amp; map layer
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {visibleFilters.map((filter) => {
                  const active = filters[filter.key];
                  return (
                    <button
                      key={filter.key}
                      type="button"
                      onClick={() => toggleFilter(filter.key)}
                      aria-pressed={active}
                      className={`h-9 rounded-full border px-3.5 text-xs font-semibold transition ${
                        active
                          ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                          : "border-espresso/15 bg-white text-espresso/75 dark:border-white/14 dark:bg-[#231c16] dark:text-[#b8a998]"
                      }`}
                    >
                      {filter.label}
                    </button>
                  );
                })}

                {hasArea && (
                  <button
                    type="button"
                    aria-pressed={showNearby}
                    onClick={() => setShowNearby((prev) => !prev)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition ${
                      showNearby
                        ? "border-amber-400/70 bg-amber-50 text-amber-950 dark:border-amber-500/50 dark:bg-amber-950/50 dark:text-amber-200"
                        : "border-espresso/15 bg-white text-espresso/75 dark:border-white/14 dark:bg-[#231c16] dark:text-[#b8a998]"
                    }`}
                  >
                    {nearbyLoading && <Loader2 className="size-3 animate-spin" />}
                    Nearby pins
                    {showNearby && !nearbyLoading && ` (${visibleNearby.length})`}
                  </button>
                )}
              </div>
            </div>

            {/* Bottom Sheet Actions */}
            <div className="mt-5 flex items-center gap-2.5 border-t border-espresso/10 pt-3.5 dark:border-white/10">
              {(activeFilterCount > 0 || (hasArea && radiusKm !== null)) && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="h-11 rounded-2xl border border-espresso/16 px-4 text-xs font-semibold text-espresso/75 transition hover:text-espresso dark:border-white/14 dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="flex h-11 flex-1 items-center justify-center rounded-2xl bg-espresso text-sm font-bold text-cream shadow-sm transition active:scale-[0.99] dark:bg-amber-400 dark:text-[#14100d]"
              >
                Show {totalListedCafes > 0 ? totalListedCafes : filtered.length}{" "}
                {(totalListedCafes > 0 ? totalListedCafes : filtered.length) === 1
                  ? "café"
                  : "cafés"}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Explorer Command Bar */}
      <section className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/90 dark:border-white/12 dark:bg-[#191410]/90">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto w-full max-w-6xl px-3 py-2.5 sm:px-4 sm:py-4">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-2.5">
            <form
              onSubmit={handleSearchSubmit}
              className="flex min-w-0 flex-1 items-center gap-2 lg:max-w-md xl:max-w-lg"
            >
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-espresso/45 dark:text-[#b8a998]" />
                <input
                  value={query}
                  onChange={(event) => {
                    setAreaSearchError(null);
                    updateQuery(event.target.value);
                  }}
                  placeholder={
                    hasArea
                      ? "Filter cafes or search a city"
                      : "Search a city, district, or cafe (e.g. Makati)"
                  }
                  aria-label="Search cafes or areas"
                  className="h-10 w-full rounded-xl border border-espresso/18 bg-white pl-10 pr-20 text-sm text-espresso shadow-[0_1px_0_rgba(35,26,18,0.04)] outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 dark:focus:border-amber-400 dark:focus:ring-amber-400/20"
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
                aria-label={
                  locating
                    ? "Locating"
                    : coords
                      ? "Refresh GPS location"
                      : "Use my location"
                }
                title={coords ? "Refresh GPS location" : "Use my location"}
                className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl text-xs font-semibold transition disabled:cursor-wait disabled:opacity-70 ${
                  coords
                    ? "size-10 border border-espresso/16 bg-white text-espresso hover:border-espresso/35 dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/28"
                    : "size-10 bg-espresso text-cream hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 sm:w-auto sm:px-3.5"
                }`}
              >
                <LocateFixed
                  aria-hidden="true"
                  className={`size-4 ${coords ? "text-caramel dark:text-amber-400" : "text-amber-300 dark:text-[#14100d]"} ${locating ? "animate-pulse" : ""}`}
                />
                {!coords && (
                  <span className="hidden sm:inline">
                    {locating ? "Locating…" : "Use GPS"}
                  </span>
                )}
              </button>
            </form>

            {/* Mobile/Tablet Single Quick-Action Chip Strip */}
            <div className="no-scrollbar -mx-3 flex items-center gap-1.5 overflow-x-auto px-3 pb-0.5 lg:hidden">
              <button
                type="button"
                onClick={() => setLocationPromptOpen(true)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-espresso/16 bg-white px-3 text-xs font-semibold text-espresso transition active:scale-95 dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6]"
              >
                {hasArea ? (
                  <span
                    className={`size-1.5 shrink-0 rounded-full ${
                      isCustomArea || !coords
                        ? "bg-caramel dark:bg-amber-400"
                        : "bg-emerald-500 dark:bg-emerald-400"
                    }`}
                    aria-hidden="true"
                  />
                ) : (
                  <MapPin
                    className="size-3.5 text-caramel dark:text-amber-400"
                    aria-hidden="true"
                  />
                )}
                <span className="max-w-[130px] truncate">
                  {hasArea ? mobileAreaLabel : "Pick area"}
                </span>
                {hasArea && (
                  <span className="text-espresso/55 dark:text-[#b8a998]">
                    · {radiusKm !== null ? `${radiusKm} km` : "Any"}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition active:scale-95 ${
                  mobileFilterBadgeCount > 0
                    ? "border-espresso bg-espresso/8 text-espresso dark:border-amber-400/50 dark:bg-amber-400/12 dark:text-amber-300"
                    : "border-espresso/16 bg-white text-espresso/80 dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6]"
                }`}
              >
                <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                <span>Filters</span>
                {mobileFilterBadgeCount > 0 && (
                  <span className="flex size-4 items-center justify-center rounded-full bg-espresso font-mono text-[10px] font-bold leading-none text-cream dark:bg-amber-400 dark:text-[#14100d]">
                    {mobileFilterBadgeCount}
                  </span>
                )}
              </button>

              {visibleFilters.map((filter) => {
                const active = filters[filter.key];
                return (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => toggleFilter(filter.key)}
                    aria-pressed={active}
                    className={`inline-flex h-9 shrink-0 items-center rounded-full border px-3 text-xs font-semibold transition active:scale-95 ${
                      active
                        ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                        : "border-espresso/16 bg-white text-espresso/75 dark:border-white/14 dark:bg-[#1c1612] dark:text-[#b8a998]"
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}

              {!hasArea &&
                STARTER_AREAS.map((area) => (
                  <button
                    key={area.name}
                    type="button"
                    onClick={() => selectAreaPreset(area)}
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-espresso/14 bg-white/85 px-3 text-xs font-medium text-espresso/80 transition active:scale-95 dark:border-white/14 dark:bg-[#1c1612] dark:text-[#d8cdc0]"
                  >
                    {area.name}
                  </button>
                ))}
            </div>

            {/* Desktop Unified Area, Radius, Source & Filter Bar */}
            {!hasArea ? (
              <div className="no-scrollbar hidden items-center gap-1.5 overflow-x-auto pb-0.5 lg:flex lg:justify-end">
                {STARTER_AREAS.map((area) => (
                  <button
                    key={area.name}
                    type="button"
                    onClick={() => selectAreaPreset(area)}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-espresso/15 bg-white/90 px-3 text-xs font-medium text-espresso/85 transition hover:border-caramel/50 hover:bg-white hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6]/85 dark:hover:border-amber-400/50 dark:hover:bg-[#251d17]"
                  >
                    <MapPin className="size-3.5 text-caramel dark:text-amber-400" />
                    {area.name}
                  </button>
                ))}
              </div>
            ) : (
              <div className="hidden shrink-0 items-center gap-2 lg:flex">
                {/* Compound Area Selector + Clear Pill */}
                <div className="inline-flex h-10 items-center divide-x divide-espresso/12 overflow-hidden rounded-xl border border-espresso/16 bg-white text-xs dark:divide-white/12 dark:border-white/14 dark:bg-[#1c1612]">
                  <button
                    type="button"
                    onClick={() => setLocationPromptOpen(true)}
                    title="Change area"
                    className="inline-flex h-full items-center gap-2 px-3 font-semibold text-espresso transition hover:bg-espresso/[0.04] dark:text-[#f5efe6] dark:hover:bg-white/[0.05]"
                  >
                    <span
                      className={`size-1.5 shrink-0 rounded-full ${
                        isCustomArea || !coords
                          ? "bg-caramel dark:bg-amber-400"
                          : "bg-emerald-500 dark:bg-emerald-400"
                      }`}
                    />
                    <span className="max-w-[110px] truncate xl:max-w-[140px]">
                      {mobileAreaLabel}
                    </span>
                    <ChevronDown
                      className="size-3.5 text-espresso/45 dark:text-[#b8a998]"
                      aria-hidden="true"
                    />
                  </button>
                  {isCustomArea && coords && (
                    <button
                      type="button"
                      onClick={resetToGpsCenter}
                      className="inline-flex h-full items-center px-2.5 text-[11px] font-semibold text-caramel-ink transition hover:bg-espresso/[0.04] dark:text-amber-400 dark:hover:bg-white/[0.05]"
                    >
                      GPS
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearLocation}
                    aria-label={coords ? "Clear location" : "Clear area"}
                    title={coords ? "Clear location" : "Clear area"}
                    className="inline-flex h-full w-8 items-center justify-center text-espresso/50 transition hover:bg-espresso/[0.05] hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/[0.08] dark:hover:text-[#f5efe6]"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>

                {/* Segmented Radius Control */}
                <div
                  className="inline-flex h-10 items-center rounded-xl border border-espresso/16 bg-white p-1 dark:border-white/14 dark:bg-[#1c1612]"
                  role="group"
                  aria-label="Search radius"
                >
                  {RADIUS_OPTIONS.map((km) => (
                    <button
                      key={km}
                      type="button"
                      aria-pressed={radiusKm === km}
                      onClick={() => setRadiusKm(km)}
                      className={`h-8 rounded-lg px-2 text-xs font-semibold transition ${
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
                    className={`h-8 rounded-lg px-2 text-xs font-semibold transition ${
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
                  className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    showNearby
                      ? "border-amber-300/80 bg-amber-50 text-amber-950 dark:border-amber-500/45 dark:bg-amber-400/12 dark:text-amber-300"
                      : "border-espresso/16 bg-white text-espresso/65 hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                  }`}
                >
                  {nearbyLoading && <Loader2 className="size-3.5 animate-spin" />}
                  Pins
                  {showNearby && !nearbyLoading && ` (${visibleNearby.length})`}
                </button>

                {singleRowDesktopBar && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleFilter("openNow")}
                      aria-pressed={filters.openNow}
                      className={`inline-flex h-10 shrink-0 items-center rounded-xl border px-3 text-xs font-semibold transition ${
                        filters.openNow
                          ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                          : "border-espresso/16 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#b8a998] dark:hover:border-white/28 dark:hover:text-[#f5efe6]"
                      }`}
                    >
                      Open now
                    </button>
                    {sortControl}
                  </>
                )}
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

          {/* Secondary Desktop Filter & Sort Row (shown when multi-filter curated list or no-area mode is active) */}
          {!singleRowDesktopBar && (
            <div className="mt-3 hidden items-center justify-between gap-2.5 border-t border-espresso/10 pt-3 dark:border-white/10 lg:flex">
              <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
                {visibleFilters.map((filter) => {
                  const active = filters[filter.key];
                  return (
                    <button
                      key={filter.key}
                      type="button"
                      onClick={() => toggleFilter(filter.key)}
                      aria-pressed={active}
                      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
                        active
                          ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                          : "border-espresso/14 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#b8a998] dark:hover:border-white/30 dark:hover:text-[#f5efe6]"
                      }`}
                    >
                      {filter.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                {(activeFilterCount > 0 ||
                  (hasArea && radiusKm !== null && radiusKm !== 5)) && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="shrink-0 px-2 text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                  >
                    Reset
                  </button>
                )}
                {sortControl}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Split Map + Results Workspace */}
      <section className="mx-auto w-full max-w-6xl px-3 py-2.5 sm:px-4 sm:py-6">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <LocalWeatherWidget
            variant="explorer"
            coords={coords}
            areaCenter={areaCenter}
            areaLabel={areaTitle}
            onRequestLocation={() => requestGeolocation(true)}
          />
          {hasArea && coords && (
            <span className="hidden text-[11px] text-espresso/55 dark:text-[#b8a998]/80 sm:inline">
              Weather updates with your current location
            </span>
          )}
        </div>

        {nearbyError && hasArea && showNearby && (
          <p
            className="mb-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200"
            role="status"
          >
            <Info className="size-4 shrink-0 text-amber-700 dark:text-amber-400" />
            {nearbyError}
          </p>
        )}

        {/* Mobile Map / List View Switcher */}
        <div
          role="tablist"
          aria-label="Explore view mode"
          className="mb-2.5 grid grid-cols-2 gap-1 rounded-2xl border border-espresso/12 bg-[#f5efe6] p-1 dark:border-white/12 dark:bg-[#191410] lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileView === "map"}
            onClick={() => setMobileView("map")}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition active:scale-[0.98] touch-manipulation ${
              mobileView === "map"
                ? "bg-espresso text-cream shadow-xs dark:bg-amber-400 dark:text-[#14100d]"
                : "text-espresso/70 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
            }`}
          >
            <MapIcon className="size-3.5" aria-hidden="true" />
            Map
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileView === "list"}
            onClick={() => setMobileView("list")}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition active:scale-[0.98] touch-manipulation ${
              mobileView === "list"
                ? "bg-espresso text-cream shadow-xs dark:bg-amber-400 dark:text-[#14100d]"
                : "text-espresso/70 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
            }`}
          >
            <List className="size-3.5" aria-hidden="true" />
            List ({totalListedCafes > 0 ? totalListedCafes : filtered.length})
          </button>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
          <div
            id="explorer-results"
            className={`order-2 min-w-0 scroll-mt-20 space-y-3 lg:order-1 lg:space-y-4 ${
              mobileView === "list" ? "block" : "hidden lg:block"
            }`}
          >
            {/* Compact List Header */}
            <div className="flex items-end justify-between gap-3 border-b border-espresso/12 pb-2.5 dark:border-white/12">
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-lg font-bold tracking-tight text-espresso dark:text-[#f5efe6] sm:text-2xl">
                  {!hasArea && cafes.length === 0
                    ? "Discover cafes on the map"
                    : hasArea && nearbyLoading && totalListedCafes === 0
                      ? "Scanning nearby cafes…"
                      : hasArea
                        ? areaTitle === "Near your location"
                          ? `${totalListedCafes} ${totalListedCafes === 1 ? "cafe" : "cafes"} near your location`
                          : `${totalListedCafes} ${totalListedCafes === 1 ? "cafe" : "cafes"} in ${areaTitle}`
                        : `${filtered.length} ${filtered.length === 1 ? "cafe" : "cafes"}`}
                </h1>
                <p className="mt-0.5 text-xs text-espresso/65 dark:text-[#b8a998]">
                  {!hasArea && cafes.length === 0
                    ? "Pick a district above, allow GPS, or drag the map and tap Search this area."
                    : hasArea && hasCuratedOnlyFilter && showNearby
                      ? "Outlets, quiet, budget, and student filters only apply to work-rated listings."
                      : hasArea && totalListedCafes > 0
                        ? "Tap any cafe for hours, specs, and directions."
                        : "Live opening hours, work specs, and cafe details."}
                </p>
              </div>
              {hasArea && totalListedCafes > 0 && (
                <span className="shrink-0 rounded-md border border-espresso/12 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-espresso/65 dark:border-white/12 dark:bg-[#1c1612] dark:text-[#b8a998] lg:hidden">
                  {effectiveSort === "distance"
                    ? "Nearest"
                    : effectiveSort === "work"
                      ? "Top score"
                      : "Lowest ₱"}
                </span>
              )}
            </div>

            {filtered.length > 0 ? (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-1">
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
                  Loading nearby coffee shops…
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
                    Nearby spots ({visibleNearby.length})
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

                <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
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
                        className={`group flex min-w-0 cursor-pointer flex-col justify-between rounded-xl border bg-white p-3.5 transition dark:bg-[#1c1612] ${
                          isSelected
                            ? "border-caramel ring-2 ring-caramel/20 dark:border-amber-400 dark:ring-amber-400/25"
                            : "border-espresso/14 hover:border-espresso/30 dark:border-white/12 dark:hover:border-white/28"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0 flex-1">
                              <h3 className="truncate font-display text-[15px] font-bold leading-snug text-espresso group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400 sm:text-base">
                                {cafe.name}
                              </h3>
                              <p className="mt-0.5 truncate text-xs text-espresso/65 dark:text-[#b8a998]">
                                {cafe.address}
                                {cafe.city ? `, ${cafe.city}` : ""}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <span className="rounded-md bg-amber-100/80 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-amber-950 dark:bg-amber-950/60 dark:text-amber-300">
                                {formatDistance(dist)}
                              </span>
                              <SaveCafeButton
                                cafe={toSavedFromNearby(cafe)}
                                variant="icon"
                              />
                            </div>
                          </div>

                          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                            <OsmStatusBadge status={openStatus} />
                            {cafe.openingHours && (
                              <span className="min-w-0 max-w-full truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
                                {cafe.openingHours}
                              </span>
                            )}
                            {extraTags.length > 0 && (
                              <span className="min-w-0 max-w-full truncate text-[11px] capitalize text-espresso/60 dark:text-[#b8a998]">
                                {extraTags.join(" · ")}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-espresso/10 pt-2 dark:border-white/10">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              selectNearbyCafe(cafe.id);
                            }}
                            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-espresso transition group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400 touch-manipulation"
                          >
                            <Navigation className="size-3.5 shrink-0 text-caramel dark:text-amber-400" />
                            Hours &amp; details
                          </button>
                          <Link
                            href={buildSuggestUrlFromNearby(cafe)}
                            onClick={(event) => event.stopPropagation()}
                            aria-label={`Add cafe details for ${cafe.name}`}
                            className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-dashed border-espresso/20 bg-[#faf7f2] px-2.5 text-[11px] font-semibold text-caramel-ink transition hover:border-caramel/45 hover:bg-white hover:text-espresso dark:border-white/18 dark:bg-[#251d17] dark:text-amber-400 dark:hover:border-amber-400/50 touch-manipulation"
                          >
                            <Plus className="size-3 shrink-0" />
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
              <div className="-mx-3 overflow-hidden border-y border-espresso/15 bg-white shadow-[0_10px_24px_-12px_rgba(35,26,18,0.16)] dark:border-white/12 dark:bg-[#1c1612] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:mx-0 sm:rounded-xl sm:border sm:shadow-[5px_5px_0_0_rgba(35,26,18,0.08)]">
                <div className="hidden items-center justify-between gap-3 border-b border-espresso/12 bg-[#f5efe6] px-4 py-2.5 dark:border-white/12 dark:bg-[#191410] sm:flex">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                      {hasArea || totalMapPins > 0
                        ? `Live map (${totalMapPins} ${totalMapPins === 1 ? "pin" : "pins"})`
                        : "Live Philippine cafe map"}
                    </p>
                    <p className="truncate text-[11px] text-espresso/65 dark:text-[#b8a998]">
                      {!hasArea && totalMapPins === 0
                        ? "Drag anywhere and select Search this area"
                        : "Select any pin for hours and details"}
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

                <div className="relative h-[calc(100dvh-16rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] min-h-[400px] max-h-[620px] sm:h-[460px] lg:h-[calc(100vh-13.5rem)] lg:min-h-[500px] lg:max-h-[640px]">
                  {nearbyLoading && !mobilePeekNearby && !mobilePeekCurated && (
                    <div className="pointer-events-none absolute bottom-3 left-3 z-10 sm:hidden">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-espresso/12 bg-white/92 px-3 py-1 text-[11px] font-semibold text-espresso shadow-sm backdrop-blur-md dark:border-white/14 dark:bg-[#191410]/92 dark:text-[#f5efe6]">
                        <Loader2 className="size-3 animate-spin text-caramel dark:text-amber-400" />
                        Scanning nearby…
                      </span>
                    </div>
                  )}
                  <CafeMap
                    cafes={mapCafes}
                    nearbyCafes={visibleNearby}
                    selectedId={hoveredId ?? mobilePeekId ?? selectedId}
                    onSelect={handleMapSelect}
                    userLocation={coords}
                    searchCenter={areaCenter}
                    onSearchArea={handleSearchArea}
                    disableMobilePopup
                    onMapClick={() => setMobilePeekId(null)}
                  />
                </div>

                {hasArea && mapCafes.length > 0 && visibleNearby.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-espresso/12 bg-[#faf7f2] px-4 py-2 text-[11px] text-espresso/75 dark:border-white/12 dark:bg-[#191410] dark:text-[#b8a998]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="inline-block size-2.5 rounded-full bg-espresso dark:bg-amber-400" />
                      Work-rated listing
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="inline-block size-2.5 rounded-full border border-stone-500 bg-cream" />
                      Nearby pin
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

      {/* Native Mobile Map Preview Card (floats cleanly above bottom dock) */}
      {mobileView === "map" && (mobilePeekNearby || mobilePeekCurated) && (
        <div
          role="region"
          aria-label="Selected cafe preview"
          className="kw-sheet-enter fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] z-[35] mx-auto max-w-md rounded-2xl border border-espresso/14 bg-white/96 p-4 shadow-[0_18px_42px_rgba(35,26,18,0.24)] backdrop-blur-xl dark:border-white/14 dark:bg-[#191410]/96 dark:shadow-[0_18px_44px_rgba(0,0,0,0.65)] lg:hidden"
        >
          {mobilePeekNearby ? (() => {
            const status = getOsmOpenStatus(mobilePeekNearby.openingHours, now);
            const locationLine =
              mobilePeekNearby.address &&
              mobilePeekNearby.city &&
              !mobilePeekNearby.address
                .toLowerCase()
                .includes(mobilePeekNearby.city.toLowerCase())
                ? `${mobilePeekNearby.address}, ${mobilePeekNearby.city}`
                : mobilePeekNearby.address || mobilePeekNearby.city;

            return (
              <div>
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span
                        className={`font-semibold ${PEEK_STATUS_TEXT[status.state]}`}
                      >
                        {status.label}
                      </span>
                      {areaCenter && (
                        <span className="font-mono text-[11px] font-medium text-espresso/60 dark:text-[#b8a998]">
                          ·{" "}
                          {formatDistance(
                            distanceKm(coords ?? areaCenter, mobilePeekNearby),
                          )}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 truncate font-display text-base font-bold leading-snug text-espresso dark:text-[#f5efe6]">
                      {mobilePeekNearby.name}
                    </h3>
                    {locationLine && (
                      <p className="mt-0.5 truncate text-xs text-espresso/60 dark:text-[#b8a998]">
                        {locationLine}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <SaveCafeButton
                      cafe={toSavedFromNearby(mobilePeekNearby)}
                      variant="icon"
                      className="rounded-full"
                    />
                    <button
                      type="button"
                      onClick={() => setMobilePeekId(null)}
                      aria-label="Close preview"
                      className="-mr-1 grid size-9 place-items-center rounded-full text-espresso/50 transition hover:bg-espresso/[0.06] hover:text-espresso active:scale-92 dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
                    >
                      <X className="size-4.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => selectNearbyCafe(mobilePeekNearby.id)}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-espresso px-3.5 text-xs font-bold text-cream transition active:scale-[0.98] dark:bg-amber-400 dark:text-[#14100d]"
                  >
                    <Navigation className="size-3.5 text-amber-300 dark:text-[#14100d]" />
                    Hours &amp; details
                  </button>
                  <Link
                    href={buildSuggestUrlFromNearby(mobilePeekNearby)}
                    className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-espresso/16 bg-white px-3.5 text-xs font-semibold text-espresso transition active:scale-[0.98] dark:border-white/14 dark:bg-[#231c16] dark:text-[#f5efe6]"
                  >
                    <Plus className="size-3.5 text-caramel dark:text-amber-400" />
                    Specs
                  </Link>
                </div>
              </div>
            );
          })() : mobilePeekCurated ? (
            <div>
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="rounded-full bg-espresso px-2 py-0.5 font-mono text-[10px] font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                      {getWorkScore(mobilePeekCurated).score.toFixed(1)}/5
                    </span>
                    <span className="font-medium text-espresso/70 dark:text-[#b8a998]">
                      {hoursLabel(mobilePeekCurated)}
                    </span>
                    <span className="font-mono text-[11px] text-espresso/60 dark:text-[#b8a998]">
                      ~₱{estimateStay(mobilePeekCurated)} / 3 hrs
                    </span>
                  </div>
                  <h3 className="mt-1 truncate font-display text-base font-bold leading-snug text-espresso dark:text-[#f5efe6]">
                    {mobilePeekCurated.name}
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-espresso/60 dark:text-[#b8a998]">
                    {mobilePeekCurated.neighborhood} ·{" "}
                    {mobilePeekCurated.wifiMbps
                      ? `${mobilePeekCurated.wifiMbps} Mbps Wi-Fi`
                      : "No Wi-Fi"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <SaveCafeButton
                    cafe={toSavedFromCurated(mobilePeekCurated)}
                    variant="icon"
                    className="rounded-full"
                  />
                  <button
                    type="button"
                    onClick={() => setMobilePeekId(null)}
                    aria-label="Close preview"
                    className="-mr-1 grid size-9 place-items-center rounded-full text-espresso/50 transition hover:bg-espresso/[0.06] hover:text-espresso active:scale-92 dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
                  >
                    <X className="size-4.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <Link
                  href={`/cafes/${mobilePeekCurated.slug}`}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-espresso px-3.5 text-xs font-bold text-cream transition active:scale-[0.98] dark:bg-amber-400 dark:text-[#14100d]"
                >
                  Open cafe page
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}
