"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Banknote,
  BookOpen,
  Clock,
  LocateFixed,
  Plug,
  Search,
  Wifi,
  Wind,
  X,
} from "lucide-react";
import { findPresetArea } from "@/lib/areas";

const QUICK_FILTERS = [
  { label: "Open now", href: "/explore?openNow=1", icon: Clock },
  { label: "Quiet space", href: "/explore?quiet=1", icon: BookOpen },
  { label: "Aircon", href: "/explore?aircon=1", icon: Wind },
  { label: "Under ₱250", href: "/explore?budget=1", icon: Banknote },
  { label: "Fast Wi-Fi", href: "/explore?fastWifi=1", icon: Wifi },
  { label: "Outlets", href: "/explore?outlets=1", icon: Plug },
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
    <div className="mt-5 sm:mt-7">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2.5 sm:flex-row"
      >
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-espresso/45 dark:text-[#b8a998] sm:left-4" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="City, district, or cafe (e.g. Makati, Baguio)"
            aria-label="Search city, district, or cafe"
            className="h-12 w-full rounded-xl border border-espresso/20 bg-white pl-10 pr-20 text-sm text-espresso shadow-[0_1px_0_rgba(35,26,18,0.04)] outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 dark:focus:border-amber-400 dark:focus:ring-amber-400/20 sm:pl-11"
          />
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="grid size-8 place-items-center rounded-md text-espresso/45 transition hover:bg-espresso/5 hover:text-espresso touch-manipulation"
              >
                <X className="size-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search on map"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-espresso/8 px-2.5 text-xs font-semibold text-espresso transition hover:bg-espresso hover:text-cream dark:bg-white/10 dark:text-[#f5efe6] dark:hover:bg-amber-400 dark:hover:text-[#14100d] touch-manipulation"
            >
              Go
              <ArrowRight className="size-3" />
            </button>
          </div>
        </div>

        <Link
          href="/explore?locate=1"
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 touch-manipulation"
        >
          <LocateFixed className="size-4 text-amber-300 dark:text-[#14100d]" aria-hidden="true" />
          Near me
        </Link>
      </form>

      <div className="no-scrollbar -mx-4 mt-3 flex flex-nowrap gap-1.5 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {QUICK_FILTERS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-espresso/14 bg-white/85 px-3 text-xs font-medium text-espresso/85 transition hover:border-espresso/30 hover:bg-white hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6]/85 dark:hover:border-white/30 dark:hover:bg-[#251d17] dark:hover:text-[#f5efe6] sm:h-auto sm:px-2.5 sm:py-1.5 touch-manipulation"
            >
              <Icon className="size-3.5 text-caramel dark:text-amber-400" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
