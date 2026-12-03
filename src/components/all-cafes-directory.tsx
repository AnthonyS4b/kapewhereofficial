"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownWideNarrow,
  ArrowUpRight,
  Clock,
  MapPin,
  Navigation,
  Plus,
  Search,
  X,
} from "lucide-react";
import { CafeCard } from "@/components/cafe-card";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import { SaveCafeButton } from "@/components/save-cafe-button";
import {
  AREA_REGIONS,
  PH_COFFEE_CORRIDORS,
  type AreaPreset,
  type AreaRegion,
} from "@/lib/areas";
import { distanceKm, formatDistance, isOpenNow } from "@/lib/cafes";
import {
  buildExploreFocusUrl,
  buildSuggestUrlFromNearby,
  getOsmOpenStatus,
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

/**
 * Searchable neighborhood cafe directory covering curated listings and live
 * OpenStreetMap coffee hubs without requiring location permission first.
 */
export default function AllCafesDirectory({ cafes }: { cafes: Cafe[] }) {
  const [selectedRegion, setSelectedRegion] = useState<"All" | AreaRegion>(
    "All",
  );
  const [selectedHub, setSelectedHub] = useState<AreaPreset>(
    PH_COFFEE_CORRIDORS[0],
  );
  const [query, setQuery] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [sortBy, setSortBy] = useState<DirectorySort>("distance");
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
  }, [selectedHub]);

  const loadingHub = hubResult?.hubName !== selectedHub.name;
  const hubError =
    hubResult?.hubName === selectedHub.name ? hubResult.error : null;

  const filteredCurated = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return cafes.filter((cafe) => {
      if (openOnly && now && !isOpenNow(cafe, now)) return false;
      if (!needle) return true;
      return [cafe.name, cafe.neighborhood, cafe.city, cafe.address]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [cafes, now, openOnly, query]);

  const filteredHubCafes = useMemo(() => {
    const raw =
      hubResult?.hubName === selectedHub.name ? hubResult.cafes : [];
    const needle = query.trim().toLowerCase();

    const matches = raw.filter((cafe) => {
      if (
        openOnly &&
        now &&
        getOsmOpenStatus(cafe.openingHours, now).state !== "open"
      ) {
        return false;
      }
      if (!needle) return true;
      return [cafe.name, cafe.address, cafe.city]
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
  }, [hubResult, now, openOnly, query, selectedHub, sortBy]);

  const hasActiveFilters = Boolean(query.trim() || openOnly);

  function resetFilters() {
    setQuery("");
    setOpenOnly(false);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      {/* District Hub Selector + Filter Bar */}
      <div className="rounded-xl border border-espresso/15 bg-white p-4 sm:p-5">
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
                    if (firstInRegion) setSelectedHub(firstInRegion);
                  }
                }}
                className={`inline-flex shrink-0 items-center rounded-lg px-2.5 py-1 text-xs font-semibold transition touch-manipulation ${
                  active
                    ? "bg-espresso/[0.09] text-espresso"
                    : "text-espresso/60 hover:bg-stone-100 hover:text-espresso"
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
                onClick={() => setSelectedHub(hub)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition touch-manipulation ${
                  active
                    ? "border-espresso bg-espresso text-cream"
                    : "border-espresso/14 bg-[#faf7f2] text-espresso/75 hover:border-espresso/30 hover:bg-white hover:text-espresso"
                }`}
              >
                <MapPin
                  className={`size-3.5 ${active ? "text-amber-300" : "text-caramel"}`}
                />
                {hub.name}
              </button>
            );
          })}
        </div>

        <div className="mt-3.5 flex flex-col gap-2.5 border-t border-espresso/10 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-espresso/45" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search cafes or streets in ${selectedHub.name}`}
              aria-label="Filter directory cafes"
              className="h-10 w-full rounded-lg border border-espresso/18 bg-[#faf7f2]/60 pl-10 pr-9 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:bg-white focus:ring-3 focus:ring-caramel/15"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear directory filter"
                className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-espresso/45 hover:bg-espresso/5 hover:text-espresso"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOpenOnly((prev) => !prev)}
              aria-pressed={openOnly}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                openOnly
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-espresso/18 bg-white text-espresso/75 hover:border-espresso/35"
              }`}
            >
              <Clock className="size-3.5 text-caramel" />
              Open now
            </button>

            <div className="relative flex-1 sm:flex-initial">
              <label htmlFor="directory-sort" className="sr-only">
                Sort district cafes
              </label>
              <ArrowDownWideNarrow className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-espresso/45" />
              <select
                id="directory-sort"
                value={sortBy}
                onChange={(event) =>
                  setSortBy(event.target.value as DirectorySort)
                }
                className="h-10 w-full appearance-none rounded-lg border border-espresso/18 bg-white pl-8 pr-7 text-xs font-semibold text-espresso/80 outline-none transition focus:border-caramel focus:ring-3 focus:ring-caramel/15 sm:w-auto"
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
                className="px-1.5 text-xs font-semibold text-caramel-ink transition hover:text-espresso"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Curated Work-Rated Section (only shown when matches exist) */}
      {filteredCurated.length > 0 && (
        <section className="mt-8 border-b border-espresso/12 pb-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-espresso">
                Work-rated listings ({filteredCurated.length})
              </h2>
              <p className="mt-0.5 text-xs text-espresso/65">
                Curated spots with verified Wi-Fi speed, power outlets, and
                three-hour stay budgets.
              </p>
            </div>
            <Link
              href="/explore"
              className="inline-flex items-center gap-1 text-xs font-semibold text-caramel-ink transition hover:text-espresso"
            >
              Compare on map
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCurated.map((cafe) => (
              <CafeCard
                key={cafe.id}
                cafe={cafe}
                openNow={now ? isOpenNow(cafe, now) : null}
                distance={null}
              />
            ))}
          </div>
        </section>
      )}

      {/* Selected Hub Live OpenStreetMap Directory */}
      <section className="mt-7">
        <div className="flex flex-col gap-3 border-b border-espresso/12 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-espresso sm:text-3xl">
              {loadingHub
                ? `Loading ${selectedHub.name}…`
                : `${filteredHubCafes.length} ${
                    filteredHubCafes.length === 1 ? "cafe" : "cafes"
                  } around ${selectedHub.name}`}
            </h2>
            <p className="mt-1 text-xs text-espresso/65 sm:text-sm">
              {selectedHub.tagline}
              <span className="ml-2 font-mono text-[11px] text-espresso/50">
                {selectedHub.lat.toFixed(2)}°N, {selectedHub.lng.toFixed(2)}°E
              </span>
            </p>
          </div>

          <Link
            href={`/explore?preset=${encodeURIComponent(selectedHub.name)}`}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/35 sm:self-auto"
          >
            <Navigation className="size-3.5 text-caramel" />
            Explore {selectedHub.name} on map
          </Link>
        </div>

        {loadingHub ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((slot) => (
              <div
                key={slot}
                aria-hidden="true"
                className="flex h-40 animate-pulse flex-col justify-between rounded-xl border border-espresso/10 bg-white/80 p-4"
              >
                <div className="space-y-2.5">
                  <div className="h-4 w-2/3 rounded bg-espresso/10" />
                  <div className="h-3 w-5/6 rounded bg-espresso/8" />
                  <div className="h-5 w-24 rounded bg-espresso/8" />
                </div>
                <div className="h-3 w-1/2 rounded bg-espresso/8" />
              </div>
            ))}
          </div>
        ) : hubError ? (
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
            {hubError}
          </div>
        ) : filteredHubCafes.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-espresso/20 bg-white/80 p-8 text-center">
            <p className="font-display text-lg font-bold text-espresso">
              {hasActiveFilters
                ? `No matching cafes in ${selectedHub.name}`
                : `No OpenStreetMap cafes loaded for ${selectedHub.name}`}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-espresso/65">
              {openOnly
                ? "Some spots do not list opening hours on OpenStreetMap. Turn off Open now to see all nearby listings."
                : "Try clearing your search or switching to another district above."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex h-9 items-center rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredHubCafes.map((cafe) => {
              const dist = distanceKm(selectedHub, cafe);
              const openStatus = getOsmOpenStatus(cafe.openingHours, now);
              const detailHref = buildExploreFocusUrl(
                cafe,
                cafe.city || selectedHub.name,
              );
              const extraTags = [
                cafe.wifiTag,
                ...cafe.cuisine.slice(0, 2),
              ].filter(Boolean);

              return (
                <article
                  key={cafe.id}
                  className="group flex flex-col justify-between rounded-xl border border-espresso/14 bg-white p-4 transition hover:border-espresso/30"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-base font-bold leading-snug text-espresso group-hover:text-caramel-ink">
                          {cafe.name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-espresso/65">
                          {cafe.address}
                          {cafe.city ? `, ${cafe.city}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="font-mono text-[11px] font-medium tabular-nums text-espresso/60">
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
                        <span className="truncate text-[11px] text-espresso/60">
                          {cafe.openingHours}
                        </span>
                      )}
                    </div>

                    {extraTags.length > 0 && (
                      <p className="mt-1.5 truncate text-[11px] text-espresso/60">
                        {extraTags.join(", ")}
                      </p>
                    )}
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-espresso/10 pt-2.5">
                    <Link
                      href={detailHref}
                      onClick={() => rememberFocusedNearbyCafe(cafe)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso transition hover:text-caramel-ink"
                    >
                      <Navigation className="size-3.5 text-caramel" />
                      Route &amp; details
                    </Link>
                    <Link
                      href={buildSuggestUrlFromNearby(cafe)}
                      aria-label={`Add cafe details for ${cafe.name}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-caramel-ink transition hover:text-espresso"
                    >
                      <Plus className="size-3" />
                      Add specs
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
