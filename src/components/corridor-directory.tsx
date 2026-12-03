"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  AREA_REGIONS,
  PH_COFFEE_CORRIDORS,
  type AreaRegion,
} from "@/lib/areas";

type RegionFilter = "All" | AreaRegion;

export default function CorridorDirectory() {
  const [region, setRegion] = useState<RegionFilter>("All");

  const visibleCorridors = useMemo(() => {
    if (region === "All") return PH_COFFEE_CORRIDORS;
    return PH_COFFEE_CORRIDORS.filter((item) => item.region === region);
  }, [region]);

  const filterTabs: readonly RegionFilter[] = ["All", ...AREA_REGIONS];

  return (
    <div className="mt-6">
      <div
        role="tablist"
        aria-label="Filter Philippine coffee corridors by region"
        className="no-scrollbar -mx-4 flex flex-nowrap gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
      >
        {filterTabs.map((tab) => {
          const active = region === tab;
          const count =
            tab === "All"
              ? PH_COFFEE_CORRIDORS.length
              : PH_COFFEE_CORRIDORS.filter((item) => item.region === tab).length;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setRegion(tab)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition touch-manipulation ${
                active
                  ? "border-espresso bg-espresso text-cream"
                  : "border-espresso/14 bg-white/85 text-espresso/75 hover:border-espresso/30 hover:bg-white hover:text-espresso"
              }`}
            >
              <span>{tab}</span>
              <span
                className={`font-mono text-[10px] ${
                  active ? "text-cream/75" : "text-espresso/45"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-px overflow-hidden rounded-xl border border-espresso/15 bg-espresso/12 sm:grid-cols-2 lg:grid-cols-3">
        {visibleCorridors.map((area) => (
          <Link
            key={area.name}
            href={`/explore?preset=${encodeURIComponent(area.name)}`}
            className="group flex min-w-0 items-center justify-between gap-3 bg-[#fbf8f3] px-4 py-3.5 transition hover:bg-white sm:px-4.5 sm:py-4"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h3 className="font-display text-base font-bold text-espresso transition group-hover:text-caramel-ink sm:text-[17px]">
                  {area.name}
                </h3>
                {region === "All" && (
                  <span className="font-mono text-[10px] font-medium text-espresso/50">
                    {area.region}
                  </span>
                )}
              </div>
              <p className="mt-0.5 line-clamp-1 text-xs leading-5 text-espresso/65">
                {area.tagline}
              </p>
              <p className="mt-1 font-mono text-[10px] text-espresso/45">
                {area.lat.toFixed(2)}°N, {area.lng.toFixed(2)}°E
              </p>
            </div>

            <ArrowUpRight className="size-4 shrink-0 text-espresso/35 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-caramel-ink" />
          </Link>
        ))}
      </div>
    </div>
  );
}
