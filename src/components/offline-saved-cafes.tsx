"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  MapPin,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { useSavedCafes } from "@/lib/saved-cafes";

export function OfflineRetryButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-espresso px-5 text-sm font-semibold text-cream shadow-sm transition hover:bg-espresso/90"
    >
      <RefreshCw className="size-4 text-amber-300" />
      Try again
    </button>
  );
}

export function OfflineSavedCafes() {
  const savedCafes = useSavedCafes();
  const curated = savedCafes.filter(
    (cafe) => cafe.kind === "curated" && cafe.slug,
  );
  const openStreetMap = savedCafes.filter((cafe) => cafe.kind === "osm");

  if (savedCafes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-espresso/20 bg-white/70 px-5 py-8 text-center">
        <Bookmark className="mx-auto size-6 text-caramel" />
        <p className="mt-2 font-display text-base font-bold text-espresso">
          Nothing saved yet
        </p>
        <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-espresso/60">
          Save a curated cafe while you&apos;re online and its detail page will be
          kept here for the next time your signal drops.
        </p>
        <Link
          href="/cafes"
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/30"
        >
          Browse cafes
          <ArrowRight className="size-3.5 text-caramel" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {curated.length > 0 && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-espresso/45">
            Ready offline
          </p>
          <ul className="mt-2 divide-y divide-espresso/8 overflow-hidden rounded-2xl border border-espresso/10 bg-white">
            {curated.map((cafe) => (
              <li key={cafe.id}>
                <Link
                  href={`/cafes/${encodeURIComponent(cafe.slug as string)}`}
                  className="flex items-center gap-3 px-4 py-3 transition hover:bg-stone-50"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-100/70 text-caramel">
                    <Bookmark className="size-4 fill-caramel/20" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-sm font-bold text-espresso">
                      {cafe.name}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-espresso/60">
                      {cafe.address}
                      {cafe.city ? `, ${cafe.city}` : ""}
                    </span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-espresso/30" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {openStreetMap.length > 0 && (
        <div>
          <div className="flex items-end justify-between gap-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-espresso/45">
              Saved map spots
            </p>
            <span className="text-[10px] font-medium text-espresso/45">
              Live details need a connection
            </span>
          </div>
          <ul className="mt-2 divide-y divide-espresso/8 overflow-hidden rounded-2xl border border-espresso/10 bg-white">
            {openStreetMap.map((cafe) => (
              <li
                key={cafe.id}
                className="flex items-center gap-3 px-4 py-3 text-espresso/75"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-stone-100 text-espresso/60">
                  <MapPin className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-sm font-bold text-espresso">
                    {cafe.name}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-espresso/60">
                    {cafe.address}
                    {cafe.city ? `, ${cafe.city}` : ""}
                  </span>
                </span>
                <WifiOff className="size-4 shrink-0 text-espresso/25" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
