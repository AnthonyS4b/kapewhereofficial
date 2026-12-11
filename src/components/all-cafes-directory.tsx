"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowDownWideNarrow,
  ArrowUpRight,
  Clock,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  Search,
  Trees,
  Wifi,
  Wind,
  X,
} from "lucide-react";
import { CafeCard } from "@/components/cafe-card";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import { SaveCafeButton } from "@/components/save-cafe-button";
import {
  AREA_REGIONS,
  findPresetArea,
  PH_COFFEE_CORRIDORS,
  type AreaPreset,
  type AreaRegion,
} from "@/lib/areas";
import {
  distanceKm,
  formatDistance,
  hasValidCoordinates,
  isOpenNow,
} from "@/lib/cafes";
import {
  getServerUrlSnapshot,
  getUrlSnapshot,
  subscribeToUrl,
  writeExplorerUrl,
} from "@/lib/explorer-nav";
import {
  buildExploreFocusUrl,
  buildSuggestUrlFromNearby,
  getOsmOpenStatus,
  getOsmSchedule,
  hasOsmWifi,
  isSameCafeSpot,
  rememberFocusedNearbyCafe,
  type NearbyCafe,
} from "@/lib/nearby";
import { toSavedFromNearby } from "@/lib/saved-cafes";
import type { Cafe } from "@/lib/types";

interface HubResult {
  hubName: string;
  cafes: NearbyCafe[];
  error: string | null;
}

type DirectorySort = "distance" | "open" | "name";

const PAGE_SIZE = 24;
const CURATED_HUB_RADIUS_KM = 15;

/**
 * Searchable neighborhood cafe directory covering curated listings and live
 * OpenStreetMap coffee hubs without requiring location permission first.
 */
export default function AllCafesDirectory({ cafes }: { cafes: Cafe[] }) {
  const search = useSyncExternalStore(
    subscribeToUrl,
    getUrlSnapshot,
    getServerUrlSnapshot,
  );

  const selectedHub = useMemo(() => {
    const rawHub = new URLSearchParams(search).get("hub");
    return (rawHub ? findPresetArea(rawHub) : null) ?? PH_COFFEE_CORRIDORS[0];
  }, [search]);

  const [selectedRegion, setSelectedRegion] = useState<"All" | AreaRegion>(
    "All",
  );
  const [query, setQuery] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [wifiOnly, setWifiOnly] = useState(false);
  const [airconOnly, setAirconOnly] = useState(false);
  const [outdoorOnly, setOutdoorOnly] = useState(false);
  const [sortBy, setSortBy] = useState<DirectorySort>("distance");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [retryNonce, setRetryNonce] = useState(0);
  const [now, setNow] = useState<Date | null>(null);
  const [hubResult, setHubResult] = useState<HubResult | null>(null);

  const visibleHubs = useMemo(() => {
    if (selectedRegion === "All") return PH_COFFEE_CORRIDORS;
    return PH_COFFEE_CORRIDORS.filter((hub) => hub.region === selectedRegion);
  }, [selectedRegion]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const targetHub = selectedHub;

    async function loadHub() {
      try {
        const res = await fetch(
          `/api/nearby-cafes?lat=${encodeURIComponent(targetHub.lat)}&lng=${encodeURIComponent(targetHub.lng)}&radiusKm=5`,
          { signal: controller.signal },
        );
        const json = (await res.json()) as {
          cafes?: NearbyCafe[];
          error?: string;
        };

        if (controller.signal.aborted) return;

        if (!res.ok) {
          setHubResult({
            hubName: targetHub.name,
            cafes: [],
            error: json.error ?? "Could not reach OpenStreetMap right now.",
          });
          return;
        }

        setHubResult({
          hubName: targetHub.name,
          cafes: json.cafes ?? [],
          error: null,
        });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setHubResult({
          hubName: targetHub.name,
          cafes: [],
          error: "Could not reach OpenStreetMap right now.",
        });
      }
    }

    void loadHub();
    return () => controller.abort();
  }, [selectedHub, retryNonce]);

  const selectHub = useCallback((hub: AreaPreset) => {
    setVisibleLimit(PAGE_SIZE);
    const next = new URLSearchParams(window.location.search);
    next.set("hub", hub.name);
    writeExplorerUrl(next);
  }, []);

  const loadingHub = hubResult?.hubName !== selectedHub.name;
  const hubError =
    hubResult?.hubName === selectedHub.name ? hubResult.error : null;

  const rawHubCafes = useMemo(
    () =>
      hubResult?.hubName === selectedHub.name
        ? hubResult.cafes.filter((cafe) =>
            hasValidCoordinates(cafe.lat, cafe.lng),
          )
        : [],
    [hubResult, selectedHub.name],
  );

  const openHubCount = useMemo(() => {
    if (!now || rawHubCafes.length === 0) return 0;
    return rawHubCafes.filter(
      (cafe) => getOsmOpenStatus(cafe.openingHours, now).state === "open",
    ).length;
  }, [now, rawHubCafes]);

  const filteredCurated = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return cafes
      .filter((cafe) => hasValidCoordinates(cafe.lat, cafe.lng))
      .map((cafe) => ({ cafe, dist: distanceKm(selectedHub, cafe) }))
      .filter(({ cafe, dist }) => {
        if (dist > CURATED_HUB_RADIUS_KM) return false;
        if (openOnly && now && !isOpenNow(cafe, now)) return false;
        if (wifiOnly && !cafe.wifiMbps) return false;
        if (airconOnly && !cafe.aircon) return false;
        if (outdoorOnly) return false;
        if (!needle) return true;
        return [
          cafe.name,
          cafe.neighborhood,
          cafe.city,
          cafe.address,
          ...cafe.tags,
        ]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      })
      .sort((a, b) => a.dist - b.dist);
  }, [
    airconOnly,
    cafes,
    now,
    openOnly,
    outdoorOnly,
    query,
    selectedHub,
    wifiOnly,
  ]);

  const filteredHubCafes = useMemo(() => {
    const needle = query.trim().toLowerCase();

    const matches = rawHubCafes.filter((cafe) => {
      if (cafes.some((verified) => isSameCafeSpot(verified, cafe))) {
        return false;
      }
      if (
        openOnly &&
        now &&
        getOsmOpenStatus(cafe.openingHours, now).state !== "open"
      ) {
        return false;
      }
      if (wifiOnly && !hasOsmWifi(cafe.wifiTag)) return false;
      if (airconOnly && cafe.aircon !== true) return false;
      if (outdoorOnly && cafe.outdoorSeating !== true) return false;
      if (!needle) return true;
      return [cafe.name, cafe.address, cafe.city, ...cafe.cuisine]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });

    return [...matches].sort((a, b) => {
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === "open") {
        const rank = (cafe: NearbyCafe) => {
          const state = getOsmOpenStatus(cafe.openingHours, now).state;
          return state === "open" ? 0 : state === "unknown" ? 1 : 2;
        };
        const diff = rank(a) - rank(b);
        if (diff !== 0) return diff;
      }
      return distanceKm(selectedHub, a) - distanceKm(selectedHub, b);
    });
  }, [
    airconOnly,
    cafes,
    now,
    openOnly,
    outdoorOnly,
    query,
    rawHubCafes,
    selectedHub,
    sortBy,
    wifiOnly,
  ]);

  const buildExploreHubUrl = useCallback(
    (radius: "5" | "any") => {
      const next = new URLSearchParams({
        preset: selectedHub.name,
        radius,
      });
      const trimmedQuery = query.trim();
      if (trimmedQuery) next.set("q", trimmedQuery);
      if (openOnly) next.set("openNow", "1");
      if (wifiOnly) next.set("fastWifi", "1");
      if (airconOnly) next.set("aircon", "1");
      return `/explore?${next.toString()}`;
    },
    [airconOnly, openOnly, query, selectedHub.name, wifiOnly],
  );

  const visibleHubCafes = useMemo(
    () => filteredHubCafes.slice(0, visibleLimit),
    [filteredHubCafes, visibleLimit],
  );

  const hasActiveFilters = Boolean(
    query.trim() || openOnly || wifiOnly || airconOnly || outdoorOnly,
  );

  function resetFilters() {
    setQuery("");
    setOpenOnly(false);
    setWifiOnly(false);
    setAirconOnly(false);
    setOutdoorOnly(false);
    setVisibleLimit(PAGE_SIZE);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      {/* District Hub Selector + Filter Bar */}
      <div className="rounded-xl border border-espresso/15 bg-white p-4 dark:border-white/14 dark:bg-[#1c1612] sm:p-5">
        <div
          role="tablist"
          aria-label="Filter regions"
          className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto pb-0.5"
        >
          {(["All", ...AREA_REGIONS] as const).map((regionTab) => {
            const active = selectedRegion === regionTab;
            return (
              <button
                key={regionTab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedRegion(regionTab);
                  if (
                    regionTab !== "All" &&
                    selectedHub.region !== regionTab
                  ) {
                    const firstInRegion = PH_COFFEE_CORRIDORS.find(
                      (hub) => hub.region === regionTab,
                    );
                    if (firstInRegion) selectHub(firstInRegion);
                  }
                }}
                className={`inline-flex shrink-0 items-center rounded-lg px-2.5 py-1 text-xs font-semibold transition touch-manipulation ${active
                  ? "bg-espresso/[0.09] text-espresso dark:bg-white/12 dark:text-[#f5efe6]"
                  : "text-espresso/60 hover:bg-stone-100 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/8 dark:hover:text-[#f5efe6]"
                  }`}
              >
                {regionTab === "All" ? "All regions" : regionTab}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Philippine coffee cities and provinces"
          className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1"
        >
          {visibleHubs.map((hub) => {
            const active = hub.name === selectedHub.name;
            return (
              <button
                key={hub.name}
                type="button"
                aria-pressed={active}
                onClick={() => selectHub(hub)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition touch-manipulation ${active
                  ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                  : "border-espresso/14 bg-[#faf7f2] text-espresso/75 hover:border-espresso/30 hover:bg-white hover:text-espresso dark:border-white/14 dark:bg-[#251d17] dark:text-[#b8a998] dark:hover:border-white/30 dark:hover:text-[#f5efe6]"
                  }`}
              >
                <MapPin
                  className={`size-3.5 ${active ? "text-amber-300 dark:text-[#14100d]" : "text-caramel dark:text-amber-400"}`}
                />
                {hub.name}
              </button>
            );
          })}
        </div>

        <div className="mt-3.5 flex flex-col gap-2.5 border-t border-espresso/10 pt-3.5 dark:border-white/10 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-espresso/45 dark:text-[#b8a998]" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder={`Search cafes or streets in ${selectedHub.name}`}
              aria-label="Filter directory cafes"
              className="h-10 w-full rounded-lg border border-espresso/18 bg-[#faf7f2]/60 pl-10 pr-9 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:bg-white focus:ring-3 focus:ring-caramel/15 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 dark:focus:border-amber-400 dark:focus:bg-[#251d17] dark:focus:ring-amber-400/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setVisibleLimit(PAGE_SIZE);
                }}
                aria-label="Clear directory filter"
                className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-espresso/45 hover:bg-espresso/5 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOpenOnly((prev) => !prev);
                setVisibleLimit(PAGE_SIZE);
              }}
              aria-pressed={openOnly}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition touch-manipulation ${openOnly
                ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-950/70 dark:text-emerald-300"
                : "border-espresso/18 bg-white text-espresso/75 hover:border-espresso/35 dark:border-white/14 dark:bg-[#251d17] dark:text-[#b8a998] dark:hover:border-white/30 dark:hover:text-[#f5efe6]"
                }`}
            >
              <Clock className="size-3.5 text-caramel dark:text-amber-400" />
              Open now
            </button>

            <button
              type="button"
              onClick={() => {
                setWifiOnly((prev) => !prev);
                setVisibleLimit(PAGE_SIZE);
              }}
              aria-pressed={wifiOnly}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition touch-manipulation ${wifiOnly
                ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                : "border-espresso/18 bg-white text-espresso/75 hover:border-espresso/35 dark:border-white/14 dark:bg-[#251d17] dark:text-[#b8a998] dark:hover:border-white/30 dark:hover:text-[#f5efe6]"
                }`}
            >
              <Wifi
                className={`size-3.5 ${wifiOnly ? "text-amber-300 dark:text-[#14100d]" : "text-caramel dark:text-amber-400"}`}
              />
              Wi-Fi
            </button>

            <button
              type="button"
              onClick={() => {
                setAirconOnly((prev) => !prev);
                setVisibleLimit(PAGE_SIZE);
              }}
              aria-pressed={airconOnly}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition touch-manipulation ${airconOnly
                ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                : "border-espresso/18 bg-white text-espresso/75 hover:border-espresso/35 dark:border-white/14 dark:bg-[#251d17] dark:text-[#b8a998] dark:hover:border-white/30 dark:hover:text-[#f5efe6]"
                }`}
            >
              <Wind
                className={`size-3.5 ${airconOnly ? "text-amber-300 dark:text-[#14100d]" : "text-caramel dark:text-amber-400"}`}
              />
              Aircon
            </button>

            <button
              type="button"
              onClick={() => {
                setOutdoorOnly((prev) => !prev);
                setVisibleLimit(PAGE_SIZE);
              }}
              aria-pressed={outdoorOnly}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition touch-manipulation ${outdoorOnly
                ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                : "border-espresso/18 bg-white text-espresso/75 hover:border-espresso/35 dark:border-white/14 dark:bg-[#251d17] dark:text-[#b8a998] dark:hover:border-white/30 dark:hover:text-[#f5efe6]"
                }`}
            >
              <Trees
                className={`size-3.5 ${outdoorOnly ? "text-amber-300 dark:text-[#14100d]" : "text-caramel dark:text-amber-400"}`}
              />
              Outdoor
            </button>

            <div className="relative flex-1 sm:flex-initial">
              <label htmlFor="directory-sort" className="sr-only">
                Sort district cafes
              </label>
              <ArrowDownWideNarrow className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-espresso/45 dark:text-[#b8a998]" />
              <select
                id="directory-sort"
                value={sortBy}
                onChange={(event) =>
                  setSortBy(event.target.value as DirectorySort)
                }
                className="h-10 w-full appearance-none rounded-lg border border-espresso/18 bg-white pl-8 pr-7 text-xs font-semibold text-espresso/80 outline-none transition focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:focus:border-amber-400 dark:focus:ring-amber-400/20 sm:w-auto"
              >
                <option value="distance">Nearest to hub</option>
                <option value="open">Open first</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-1.5 text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Curated Work-Rated Section (scoped near active hub) */}
      {filteredCurated.length > 0 && (
        <section className="mt-8 border-b border-espresso/12 pb-8 dark:border-white/12">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-espresso dark:text-[#f5efe6]">
                Work-rated near {selectedHub.name} ({filteredCurated.length})
              </h2>
              <p className="mt-0.5 text-xs text-espresso/65 dark:text-[#b8a998]">
                Verified Wi-Fi speed, power outlets, and three-hour stay budgets
                within {CURATED_HUB_RADIUS_KM} km.
              </p>
            </div>
            <Link
              href={buildExploreHubUrl("any")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
            >
              Compare on map
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCurated.map(({ cafe, dist }) => (
              <CafeCard
                key={cafe.id}
                cafe={cafe}
                openNow={now ? isOpenNow(cafe, now) : null}
                distance={dist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Selected Hub Live OpenStreetMap Directory */}
      <section className="mt-7">
        <div className="flex flex-col gap-4 border-b border-espresso/12 pb-5 dark:border-white/12 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-espresso/15 bg-latte dark:border-white/14 dark:bg-[#251d17] sm:h-20 sm:w-28">
              <Image
                src={selectedHub.image}
                alt={selectedHub.imageAlt}
                fill
                sizes="(max-width: 640px) 96px, 112px"
                className="object-cover"
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-2xl font-bold tracking-tight text-espresso dark:text-[#f5efe6] sm:text-3xl">
                  {loadingHub
                    ? `Loading ${selectedHub.name}…`
                    : `${filteredHubCafes.length} ${filteredHubCafes.length === 1 ? "cafe" : "cafes"
                    } around ${selectedHub.name}`}
                </h2>
                {!loadingHub && !hubError && now && openHubCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900 dark:border-emerald-800/50 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <span className="size-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                    {openHubCount} open now
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-espresso/65 dark:text-[#b8a998] sm:text-sm">
                {selectedHub.tagline}
                <span className="ml-2 font-mono text-[11px] text-espresso/50 dark:text-[#b8a998]/70">
                  {selectedHub.lat.toFixed(2)}°N, {selectedHub.lng.toFixed(2)}°E
                </span>
              </p>
            </div>
          </div>

          <Link
            href={buildExploreHubUrl("5")}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 self-start rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/35 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30 sm:h-9 sm:self-auto"
          >
            <Navigation className="size-3.5 text-caramel dark:text-amber-400" />
            Explore {selectedHub.name} on map
          </Link>
        </div>

        {loadingHub ? (
          <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((slot) => (
              <div
                key={slot}
                aria-hidden="true"
                className="flex h-40 animate-pulse flex-col justify-between rounded-xl border border-espresso/10 bg-white/80 p-4 dark:border-white/12 dark:bg-[#1c1612]"
              >
                <div className="space-y-2.5">
                  <div className="h-4 w-2/3 rounded bg-espresso/10 dark:bg-white/10" />
                  <div className="h-3 w-5/6 rounded bg-espresso/8 dark:bg-white/8" />
                  <div className="h-5 w-24 rounded bg-espresso/8 dark:bg-white/8" />
                </div>
                <div className="h-3 w-1/2 rounded bg-espresso/8 dark:bg-white/8" />
              </div>
            ))}
          </div>
        ) : hubError ? (
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
            <p>{hubError}</p>
            <button
              type="button"
              onClick={() => setRetryNonce((n) => n + 1)}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700/60 dark:bg-[#1c1612] dark:text-amber-300 dark:hover:bg-[#251d17] touch-manipulation"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Retry loading
            </button>
          </div>
        ) : filteredHubCafes.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-espresso/20 bg-white/80 p-8 text-center dark:border-white/16 dark:bg-[#1c1612]">
            <p className="font-display text-lg font-bold text-espresso dark:text-[#f5efe6]">
              {hasActiveFilters
                ? `No matching cafes in ${selectedHub.name}`
                : `No OpenStreetMap cafes loaded for ${selectedHub.name}`}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
              {openOnly
                ? "Some spots do not list opening hours on OpenStreetMap. Turn off Open now to see all nearby listings."
                : "Try clearing your amenity or search filters above, or switch to another district."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex h-9 items-center rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleHubCafes.map((cafe) => {
                const dist = distanceKm(selectedHub, cafe);
                const schedule = getOsmSchedule(cafe.openingHours, now);
                const detailHref = buildExploreFocusUrl(
                  cafe,
                  cafe.city || selectedHub.name,
                );
                const hoursSummary = cafe.openingHours
                  ? schedule.transitionNote ?? schedule.todaySummary
                  : null;
                const extraTags = [
                  cafe.wifiTag,
                  cafe.aircon === true
                    ? "Aircon"
                    : cafe.aircon === false
                      ? "Open-air"
                      : null,
                  cafe.outdoorSeating === true ? "Outdoor seats" : null,
                  ...cafe.cuisine.slice(0, 2),
                ].filter((tag): tag is string => Boolean(tag));

                return (
                  <article
                    key={cafe.id}
                    className="group flex min-w-0 flex-col justify-between rounded-xl border border-espresso/14 bg-white p-4 transition hover:border-espresso/30 dark:border-white/12 dark:bg-[#1c1612] dark:hover:border-white/28"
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
                          <span className="font-mono text-[11px] font-medium tabular-nums text-espresso/60 dark:text-[#b8a998]">
                            {formatDistance(dist)}
                          </span>
                          <SaveCafeButton
                            cafe={toSavedFromNearby(cafe)}
                            variant="icon"
                          />
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <OsmStatusBadge status={schedule.status} />
                        {hoursSummary && (
                          <span className="truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
                            {hoursSummary}
                          </span>
                        )}
                      </div>

                      {extraTags.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {extraTags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-[#faf7f2] px-2 py-0.5 text-[10px] font-medium capitalize text-espresso/75 ring-1 ring-espresso/10 dark:bg-[#251d17] dark:text-[#b8a998] dark:ring-white/12"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-espresso/10 pt-2.5 dark:border-white/10">
                      <Link
                        href={detailHref}
                        onClick={() => rememberFocusedNearbyCafe(cafe)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso transition hover:text-caramel-ink dark:text-[#f5efe6] dark:hover:text-amber-400"
                      >
                        <Navigation className="size-3.5 text-caramel dark:text-amber-400" />
                        Route &amp; details
                      </Link>
                      <Link
                        href={buildSuggestUrlFromNearby(cafe)}
                        aria-label={`Add cafe details for ${cafe.name}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                      >
                        <Plus className="size-3" />
                        Add specs
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {filteredHubCafes.length > visibleLimit && (
              <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-xl border border-espresso/12 bg-[#f5efe6]/70 px-4 py-3.5 dark:border-white/12 dark:bg-[#191410] sm:flex-row">
                <p className="font-mono text-xs text-espresso/70 dark:text-[#b8a998]">
                  Showing {visibleHubCafes.length} of {filteredHubCafes.length}{" "}
                  cafes around {selectedHub.name}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((cur) => cur + PAGE_SIZE)}
                    className="inline-flex h-9 items-center rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 touch-manipulation"
                  >
                    Show {Math.min(PAGE_SIZE, filteredHubCafes.length - visibleLimit)}{" "}
                    more
                  </button>
                  {filteredHubCafes.length - visibleLimit > PAGE_SIZE && (
                    <button
                      type="button"
                      onClick={() => setVisibleLimit(filteredHubCafes.length)}
                      className="inline-flex h-9 items-center rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/35 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30 touch-manipulation"
                    >
                      Show all ({filteredHubCafes.length})
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
