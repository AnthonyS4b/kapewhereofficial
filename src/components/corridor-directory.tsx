"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  AREA_REGIONS,
  PH_COFFEE_CORRIDORS,
  type AreaRegion,
} from "@/lib/areas";

type RegionFilter = "All" | AreaRegion;

export default function CorridorDirectory() {
  const [region, setRegion] = useState<RegionFilter>("All");
  const gridRef = useRef<HTMLDivElement>(null);
  const hasArrivedRef = useRef(false);

  const visibleCorridors = useMemo(() => {
    if (region === "All") return PH_COFFEE_CORRIDORS;
    return PH_COFFEE_CORRIDORS.filter((item) => item.region === region);
  }, [region]);

  // The corridor index assembles once, in a short wave, when it first
  // scrolls into view. Content stays visible when JS or motion is unavailable.
  useEffect(() => {
    const el = gridRef.current;
    if (!el || typeof window === "undefined") return;

    if (
      hasArrivedRef.current ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      el.dataset.arrive = "settled";
      return;
    }

    el.dataset.arrive = "pending";

    if (typeof IntersectionObserver === "undefined") {
      el.dataset.arrive = "settled";
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          hasArrivedRef.current = true;
          el.dataset.arrive = "settled";
          observer.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px -10% 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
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
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition touch-manipulation ${active
                ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                : "border-espresso/14 bg-white/85 text-espresso/75 hover:border-espresso/30 hover:bg-white hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#b8a998] dark:hover:border-white/30 dark:hover:bg-[#251d17] dark:hover:text-[#f5efe6]"
                }`}
            >
              <span>{tab}</span>
              <span
                className={`font-mono text-[10px] ${active ? "text-cream/75 dark:text-[#14100d]/75" : "text-espresso/45 dark:text-[#b8a998]/70"
                  }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div
        key={region}
        ref={gridRef}
        className="kw-tab-enter mt-4 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {visibleCorridors.map((area) => (
          <Link
            key={area.name}
            href={`/explore?preset=${encodeURIComponent(area.name)}`}
            className="group flex h-full min-w-0 flex-col justify-between gap-4 rounded-xl border border-espresso/15 bg-white px-4 py-3.5 transition hover:border-espresso/30 hover:shadow-[4px_4px_0_0_rgba(35,26,18,0.06)] dark:border-white/12 dark:bg-[#1c1612] dark:hover:border-white/28 dark:hover:shadow-[0_10px_24px_rgba(0,0,0,0.35)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-[15px] font-bold leading-snug text-espresso transition group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400 sm:text-base">
                  {area.name}
                </h3>
                <p className="mt-0.5 line-clamp-2 text-xs leading-4 text-espresso/65 dark:text-[#b8a998]">
                  {area.tagline}
                </p>
              </div>
              <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-espresso/35 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-caramel-ink dark:text-[#b8a998]/55 dark:group-hover:text-amber-400" />
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-espresso/10 pt-2.5 font-mono text-[10px] text-espresso/45 dark:border-white/10 dark:text-[#b8a998]/70">
              <span className="truncate text-caramel-ink/80 dark:text-amber-400/90">
                {area.region}
              </span>
              <span className="shrink-0">Not yet rated</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
