"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Clock,
  Coffee,
  Loader2,
  MapPin,
  Navigation,
  Search,
  X,
} from "lucide-react";
import { CafeCard } from "@/components/cafe-card";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import { SaveCafeButton } from "@/components/save-cafe-button";
import { STARTER_AREAS, type AreaPreset } from "@/lib/areas";
import { distanceKm, formatDistance, isOpenNow } from "@/lib/cafes";
import { getOsmOpenStatus, type NearbyCafe } from "@/lib/nearby";
import { toSavedFromNearby } from "@/lib/saved-cafes";
import type { Cafe } from "@/lib/types";

interface HubResult {
  hubName: string;
  cafes: NearbyCafe[];
  error: string | null;
}

/**
 * Searchable neighborhood cafe directory covering curated listings and live
 * OpenStreetMap coffee hubs without requiring location permission first.
 */
export default function AllCafesDirectory({ cafes }: { cafes: Cafe[] }) {
  const [selectedHub, setSelectedHub] = useState<AreaPreset>(STARTER_AREAS[0]);
  const [query, setQuery] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [hubResult, setHubResult] = useState<HubResult | null>(null);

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
    return raw.filter((cafe) => {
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
  }, [hubResult, now, openOnly, query, selectedHub.name]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      {cafes.length > 0 && (
        <section className="mb-10">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
                Curated guide
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-espresso">
                Featured cafes ({filteredCurated.length})
              </h2>
            </div>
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

      {/* District selector + filters */}
      <div className="flex flex-col gap-4 rounded-2xl border border-espresso/10 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-espresso/40" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Filter cafes in ${selectedHub.name}…`}
              aria-label="Filter directory cafes"
              className="h-11 w-full rounded-xl border border-espresso/15 bg-stone-50/50 pl-10 pr-9 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel/60 focus:bg-white focus:ring-4 focus:ring-caramel/10"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear directory filter"
                className="absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-espresso/45 hover:bg-espresso/5 hover:text-espresso"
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
              className={`inline-flex h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition ${
                openOnly
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-espresso/15 bg-white text-espresso/75 hover:border-espresso/30"
              }`}
            >
              <Clock className="size-3.5 text-caramel" />
              Open now
            </button>
            <Link
              href={`/explore?preset=${encodeURIComponent(selectedHub.name)}`}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
            >
              <Navigation className="size-3.5 text-amber-300" />
              View {selectedHub.name} on map
            </Link>
          </div>
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {STARTER_AREAS.map((hub) => {
            const active = hub.name === selectedHub.name;
            return (
              <button
                key={hub.name}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedHub(hub)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-espresso bg-espresso text-cream"
                    : "border-espresso/15 bg-stone-50 text-espresso/75 hover:border-espresso/30 hover:bg-white hover:text-espresso"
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
      </div>

      {/* Results header */}
      <div className="mt-6 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
            {selectedHub.tagline}
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-espresso sm:text-3xl">
            {loadingHub
              ? `Loading ${selectedHub.name} cafes…`
              : `${filteredHubCafes.length} ${
                  filteredHubCafes.length === 1 ? "cafe" : "cafes"
                } in ${selectedHub.name}`}
          </h2>
        </div>
      </div>

      {loadingHub ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((slot) => (
            <div
              key={slot}
              className="h-44 animate-pulse rounded-2xl border border-espresso/10 bg-white/80 p-4"
            >
              <div className="flex items-center gap-2 text-xs text-espresso/45">
                <Loader2 className="size-3.5 animate-spin text-caramel" />
                Loading OpenStreetMap listings…
              </div>
            </div>
          ))}
        </div>
      ) : hubError ? (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
          {hubError}
        </div>
      ) : filteredHubCafes.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-espresso/20 bg-white/80 p-8 text-center">
          <p className="font-display text-lg font-semibold text-espresso">
            No cafes match right now
          </p>
          <p className="mt-1 text-sm text-espresso/65">
            Try clearing your filter or switching to another Philippine hub
            above.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredHubCafes.map((cafe) => {
            const dist = distanceKm(selectedHub, cafe);
            const openStatus = getOsmOpenStatus(cafe.openingHours, now);
            const detailParams = new URLSearchParams({
              focus: cafe.id,
              lat: String(cafe.lat),
              lng: String(cafe.lng),
              label: cafe.city || selectedHub.name,
            });
            return (
              <article
                key={cafe.id}
                className="flex flex-col justify-between rounded-2xl border border-espresso/10 bg-white p-4 shadow-xs transition hover:border-espresso/25"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium tabular-nums text-espresso/60">
                      {formatDistance(dist)} from hub
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-base font-bold leading-snug text-espresso">
                    {cafe.name}
                  </h3>
                  <p className="mt-1 flex items-start gap-1.5 text-xs text-espresso/65">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-caramel" />
                    <span>
                      {cafe.address}
                      {cafe.city ? `, ${cafe.city}` : ""}
                    </span>
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <OsmStatusBadge status={openStatus} />
                    {cafe.openingHours && (
                      <span className="text-[11px] text-espresso/60">
                        {cafe.openingHours}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <Link
                    href={`/explore?${detailParams.toString()}`}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-espresso/10 bg-espresso/[0.06] px-3 text-xs font-semibold text-espresso transition hover:bg-espresso hover:text-cream"
                  >
                    <Navigation className="size-3.5 text-caramel" />
                    Route &amp; info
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
      )}
    </div>
  );
}
