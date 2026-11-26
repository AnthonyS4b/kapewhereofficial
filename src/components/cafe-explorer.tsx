"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowDownWideNarrow,
  Banknote,
  Clock,
  GraduationCap,
  Info,
  LocateFixed,
  Plug,
  Search,
  SlidersHorizontal,
  Snowflake,
  Volume2,
  Wifi,
  X,
} from "lucide-react";
import { CafeCard } from "@/components/cafe-card";
import {
  distanceKm,
  estimateStay,
  getWorkScore,
  isOpenNow,
} from "@/lib/cafes";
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
  { key: "openNow", label: "Open now", icon: Clock },
  { key: "outlets", label: "Outlets", icon: Plug },
  { key: "quiet", label: "Quiet", icon: Volume2 },
  { key: "fastWifi", label: "Fast wifi", icon: Wifi },
  { key: "aircon", label: "Aircon", icon: Snowflake },
  { key: "budget", label: "Under ₱250 / 3 hrs", icon: Banknote },
  { key: "student", label: "Student discount", icon: GraduationCap },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];
type Filters = Record<FilterKey, boolean>;
type SortKey = "work" | "price" | "distance";

const FILTER_KEYS = FILTERS.map((filter) => filter.key);
const RADIUS_OPTIONS = [1, 3, 5, 10] as const;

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

const FILTERS_EVENT = "kapewhere:filters";

function subscribeToUrl(callback: () => void) {
  window.addEventListener("popstate", callback);
  window.addEventListener(FILTERS_EVENT, callback);

  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(FILTERS_EVENT, callback);
  };
}

function getUrlSnapshot() {
  return window.location.search;
}

function getServerUrlSnapshot() {
  return "";
}

function writeUrl(params: URLSearchParams) {
  const search = params.toString();
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`,
  );
  window.dispatchEvent(new Event(FILTERS_EVENT));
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
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(
    cafes[0]?.id ?? null,
  );
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const distances = useMemo(() => {
    if (!coords) return null;
    return new Map(
      cafes.map((cafe) => [cafe.id, distanceKm(coords, cafe)] as const),
    );
  }, [cafes, coords]);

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

      if (coords && radiusKm !== null) {
        const km = distances?.get(cafe.id);
        if (km === undefined || km > radiusKm) return false;
      }

      return true;
    });

    if (sort === "distance" && distances) {
      return [...list].sort(
        (a, b) =>
          (distances.get(a.id) ?? Number.POSITIVE_INFINITY) -
          (distances.get(b.id) ?? Number.POSITIVE_INFINITY),
      );
    }

    if (sort === "price") {
      return [...list].sort(
        (a, b) => estimateStay(a, 3) - estimateStay(b, 3),
      );
    }

    return [...list].sort(
      (a, b) => getWorkScore(b).score - getWorkScore(a).score,
    );
  }, [cafes, coords, distances, filters, now, query, radiusKm, sort]);

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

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
    setGeoError(null);
    setSort("work");
  }

  function clearLocation() {
    setCoords(null);
    setRadiusKm(null);
    setGeoError(null);
    if (sort === "distance") setSort("work");
  }

  function handleNearMe() {
    if (!("geolocation" in navigator)) {
      setGeoError("Geolocation isn't available in this browser.");
      return;
    }

    setLocating(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setSort("distance");
        setRadiusKm(5);
        setGeoError(null);
        setLocating(false);
      },
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Location permission denied. Allow location access or browse by area."
            : error.code === error.TIMEOUT
              ? "Getting your location timed out. Try again or browse by area."
              : "We couldn't get your location. Try again or browse by area.";

        setGeoError(message);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  }

  return (
    <>
      <section className="relative overflow-hidden border-b border-espresso/10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_#f0dcc0_0%,_transparent_55%),radial-gradient(ellipse_at_bottom_right,_#dce7d9_0%,_transparent_50%)]" />
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-12 sm:pb-14 sm:pt-16">
          <div className="inline-flex items-center gap-2 rounded-full border border-espresso/15 bg-white/70 px-3 py-1 text-[11px] font-semibold text-espresso/65 backdrop-blur">
            <span className="size-1.5 rounded-full bg-emerald-600" />
            Quezon City beta · 12 sample cafes
          </div>

          <h1 className="mt-5 max-w-3xl font-display text-4xl font-semibold leading-[1.03] tracking-tight sm:text-6xl">
            Find a cafe you can{" "}
            <span className="italic text-caramel">actually</span> work from.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-espresso/65 sm:text-lg">
            Verified wifi, outlets, noise, and real 3-hour costs — so you don&apos;t
            waste a commute on a cafe with no seats or no plugs.
          </p>

          <div className="mt-7 flex max-w-2xl flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-espresso/40" />
              <input
                value={query}
                onChange={(event) => updateQuery(event.target.value)}
                placeholder="Search cafe, area, or vibe…"
                aria-label="Search cafes"
                className="h-14 w-full rounded-xl border border-espresso/15 bg-white/90 pl-12 pr-10 text-sm text-espresso shadow-sm outline-none transition placeholder:text-espresso/55 focus:border-caramel/60 focus:ring-4 focus:ring-caramel/10"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => updateQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-espresso/40 transition hover:bg-espresso/5 hover:text-espresso"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleNearMe}
              disabled={locating}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-xl border border-espresso/15 bg-white/90 px-5 text-sm font-semibold text-espresso shadow-sm transition hover:border-espresso/30 hover:bg-white disabled:cursor-wait disabled:opacity-70"
            >
              <LocateFixed
                className={`size-4 text-caramel ${locating ? "animate-pulse" : ""}`}
              />
              {locating ? "Locating…" : "Near me"}
            </button>
          </div>

          {geoError && (
            <p
              className="mt-2 flex items-start gap-1.5 text-xs text-amber-800"
              role="alert"
            >
              <LocateFixed className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
              {geoError}
            </p>
          )}

          {coords && (
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 rounded-xl border border-espresso/10 bg-white/75 px-3 py-2 shadow-sm backdrop-blur">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso/75">
                <span className="size-2 rounded-full bg-emerald-600" />
                Near your location
              </span>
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
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      radiusKm === km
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
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    radiusKm === null
                      ? "bg-espresso text-cream"
                      : "bg-stone-100 text-espresso/60 hover:bg-stone-200 hover:text-espresso"
                  }`}
                >
                  Any
                </button>
              </div>
              <button
                type="button"
                onClick={clearLocation}
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-espresso/50 transition hover:text-espresso"
              >
                <X className="size-3" />
                Clear location
              </button>
            </div>
          )}

          <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((filter) => {
              const Icon = filter.icon;
              const active = filters[filter.key];
              return (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => toggleFilter(filter.key)}
                  aria-pressed={active}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "border-espresso bg-espresso text-cream"
                      : "border-espresso/15 bg-white/70 text-espresso/65 hover:border-espresso/30 hover:text-espresso"
                  }`}
                >
                  <Icon className="size-3.5" />
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
              Quezon City beta
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">
              {filtered.length}{" "}
              {filtered.length === 1 ? "cafe" : "cafes"} within reach
            </h2>
            <p className="mt-1 text-sm text-espresso/65">
              Work-friendly filters, not just “open now.”
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="text-xs font-semibold text-caramel transition hover:text-espresso"
              >
                Clear {activeFilterCount}
              </button>
            )}
            <label htmlFor="sort" className="sr-only">
              Sort cafes
            </label>
            <div className="relative">
              <ArrowDownWideNarrow className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-espresso/40" />
              <select
                id="sort"
                value={sort}
                onChange={(event) => setSort(event.target.value as SortKey)}
                className="h-10 appearance-none rounded-lg border border-espresso/15 bg-white pl-9 pr-8 text-xs font-semibold text-espresso/75 outline-none transition focus:border-caramel/60 focus:ring-4 focus:ring-caramel/10"
              >
                <option value="work">Work score</option>
                <option value="price">Lowest 3-hr cost</option>
                {coords && <option value="distance">Distance</option>}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="order-2 lg:order-1">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-espresso/20 bg-white/60 p-10 text-center">
                <SlidersHorizontal className="mx-auto size-8 text-espresso/30" />
                <h3 className="mt-3 font-display text-xl font-semibold">
                  No cafes match yet
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-sm text-espresso/65">
                  {coords && radiusKm !== null
                    ? `No cafes within ${radiusKm} km of you. Try a wider radius or remove a filter.`
                    : "Try removing a filter or searching a different area."}
                </p>
                <button
                  type="button"
                  onClick={clearAll}
                  className="mt-4 inline-flex h-10 items-center rounded-lg bg-espresso px-4 text-sm font-semibold text-cream transition hover:bg-espresso/90"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {filtered.map((cafe) => (
                  <CafeCard
                    key={cafe.id}
                    cafe={cafe}
                    openNow={now ? isOpenNow(cafe, now) : null}
                    distance={distances?.get(cafe.id) ?? null}
                  />
                ))}
              </div>
            )}
          </div>

          <aside className="order-1 lg:order-2">
            <div className="lg:sticky lg:top-20">
              <div className="overflow-hidden rounded-2xl border border-espresso/10 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-espresso/10 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold">Map view</p>
                    <p className="text-[11px] text-espresso/65">
                      {filtered.length} cafes · tap a pin for details
                    </p>
                  </div>
                  <span className="rounded-full bg-stone-100 px-2 py-1 text-[10px] font-semibold text-espresso/65">
                    QC beta
                  </span>
                </div>
                <div className="h-[340px] lg:h-[480px]">
                  <CafeMap
                    cafes={filtered}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    userLocation={coords}
                  />
                </div>
              </div>
              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-4 text-espresso/65">
                <Info className="mt-0.5 size-3 shrink-0" />
                Sample data for the walking skeleton. Verify hours and prices
                before visiting.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
