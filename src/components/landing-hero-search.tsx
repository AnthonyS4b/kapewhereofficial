"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Banknote,
  Clock,
  Coffee,
  MapPin,
  Plug,
  Search,
  Wifi,
  X,
} from "lucide-react";
import { findPresetArea, STARTER_AREAS } from "@/lib/areas";

const QUICK_FILTERS = [
  { label: "Open now", href: "/explore?openNow=1", icon: Clock },
  { label: "Fast Wi-Fi", href: "/explore?fastWifi=1", icon: Wifi },
  { label: "Power outlets", href: "/explore?outlets=1", icon: Plug },
  { label: "Under ₱250 / 3 hrs", href: "/explore?budget=1", icon: Banknote },
] as const;

const LEGACY_EXPLORER_PARAMS = [
  "locate",
  "preset",
  "focus",
  "openNow",
  "lat",
  "lng",
  "q",
] as const;

export default function LandingHeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  // Forward legacy explorer query bookmarks (e.g. /?locate=1) cleanly to /explore.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (LEGACY_EXPLORER_PARAMS.some((key) => params.has(key))) {
      router.replace(`/explore${window.location.search}`);
    }
  }, [router]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      router.push("/explore");
      return;
    }

    const preset = findPresetArea(trimmed);
    if (preset) {
      router.push(`/explore?preset=${encodeURIComponent(preset.name)}`);
      return;
    }

    router.push(`/explore?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <div className="mt-6">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2.5 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-espresso/40 sm:left-4 sm:size-5" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search a city, district, or cafe (e.g. Dasmariñas, Makati)…"
            aria-label="Search city, district, or cafe"
            className="h-12 w-full rounded-xl border border-espresso/15 bg-white/95 pl-10 pr-20 text-sm text-espresso shadow-sm outline-none transition placeholder:text-espresso/45 focus:border-caramel/60 focus:ring-4 focus:ring-caramel/10 sm:h-13 sm:pl-12"
          />
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="grid size-7 place-items-center rounded-full text-espresso/45 transition hover:bg-espresso/5 hover:text-espresso"
              >
                <X className="size-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search on map"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-espresso/8 px-2.5 text-xs font-semibold text-espresso transition hover:bg-espresso hover:text-cream"
            >
              Go
              <ArrowRight className="size-3" />
            </button>
          </div>
        </div>

        <Link
          href="/explore?locate=1"
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-espresso px-5 text-sm font-semibold text-cream shadow-md shadow-espresso/15 transition hover:bg-espresso/90 sm:h-13"
        >
          <Coffee className="size-4 text-amber-300" aria-hidden="true" />
          Find cafes near me
        </Link>
      </form>

      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 text-[11px] font-semibold text-espresso/55">
          Popular hubs:
        </span>
        {STARTER_AREAS.map((area) => (
          <Link
            key={area.name}
            href={`/explore?preset=${encodeURIComponent(area.name)}`}
            className="inline-flex items-center gap-1 rounded-full border border-espresso/12 bg-white/85 px-2.5 py-1 text-[11px] font-medium text-espresso/75 transition hover:border-caramel/40 hover:bg-white hover:text-espresso"
          >
            <MapPin className="size-2.5 text-caramel" />
            {area.name}
          </Link>
        ))}
      </div>

      <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
        {QUICK_FILTERS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-espresso/12 bg-cream/90 px-3 py-1.5 text-xs font-semibold text-espresso/70 transition hover:border-espresso/30 hover:bg-white hover:text-espresso"
            >
              <Icon className="size-3.5 text-caramel" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
