import type { Metadata } from "next";
import Link from "next/link";
import {
  Bookmark,
  Clock3,
  Compass,
  Home,
  Info,
  Map,
  MapPin,
  Navigation,
  Search,
  Smartphone,
  UserRound,
  WifiOff,
} from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import DitherBackground from "@/components/dither-background";
import {
  OfflineRetryButton,
  OfflineSavedCafes,
} from "@/components/offline-saved-cafes";

export const metadata: Metadata = {
  title: "Offline",
  description:
    "KapeWhere's offline guide. Open saved cafes and recently viewed pages without a connection.",
  robots: {
    index: false,
    follow: false,
  },
};

const CACHED_PAGES = [
  {
    href: "/",
    label: "Home",
    detail: "Search and featured cafes",
    icon: Home,
  },
  {
    href: "/cafes",
    label: "All Cafés",
    detail: "Browse by district",
    icon: MapPin,
  },
  {
    href: "/explore",
    label: "Explore",
    detail: "Cached map shell",
    icon: Compass,
  },
  {
    href: "/about",
    label: "About",
    detail: "How KapeWhere works",
    icon: Info,
  },
] as const;

const STILL_WORKS = [
  {
    icon: Bookmark,
    title: "Your saved cafes",
    body: "Curated cafe detail pages you saved are kept on this device.",
  },
  {
    icon: Clock3,
    title: "Recently viewed pages",
    body: "Public pages you opened while online remain available.",
  },
  {
    icon: Smartphone,
    title: "The app shell",
    body: "Navigation, styles, and your shortlist load without a signal.",
  },
] as const;

const NEEDS_CONNECTION = [
  { icon: Map, label: "Live map tiles and new nearby-cafe searches" },
  { icon: Navigation, label: "Walking and driving directions" },
  { icon: Search, label: "Fresh cafe data and open-now checks" },
  { icon: UserRound, label: "Signing in and syncing changes" },
] as const;

export default function OfflinePage() {
  return (
    <div className="relative overflow-hidden">
      <DitherBackground variant="subtle" />

      <div className="relative mx-auto max-w-4xl px-4 pb-16 pt-10 sm:pb-20 sm:pt-14">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex items-center gap-2 rounded-full border border-espresso/15 bg-white/80 px-3 py-1 text-[11px] font-semibold text-espresso/75 backdrop-blur dark:border-white/14 dark:bg-[#1c1612]/85 dark:text-[#f5efe6]/85">
            <BrandLogo variant="mark" alt="" className="h-4 w-auto" />
            KapeWhere offline
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-espresso px-3 py-1.5 text-[11px] font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
            <WifiOff className="size-3.5 text-amber-300 dark:text-[#14100d]" />
            No connection
          </span>
        </div>

        <div className="mt-6 max-w-2xl">
          <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-tight text-espresso dark:text-[#f5efe6] sm:text-5xl">
            Signal dropped.
            <br />
            Your shortlist didn&apos;t.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-espresso/70 dark:text-[#b8a998] sm:text-base">
            This page is stored on your device, along with the public pages
            you&apos;ve already visited and your saved curated cafes. Reconnect
            when you&apos;re ready for the live map and fresh hours.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <OfflineRetryButton />
          <a
            href="#saved-cafes"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-espresso/15 bg-white px-5 text-sm font-semibold text-espresso transition hover:border-espresso/30 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30"
          >
            <Bookmark className="size-4 text-caramel dark:text-amber-400" />
            Saved cafes
          </a>
        </div>

        <section
          id="saved-cafes"
          className="mt-10 scroll-mt-24 rounded-2xl border border-espresso/10 bg-[#f4efe6]/70 p-4 dark:border-white/12 dark:bg-[#191410] sm:p-5"
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel dark:text-amber-400">
                Your offline shortlist
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-espresso dark:text-[#f5efe6]">
                Saved cafes
              </h2>
            </div>
            <Link
              href="/cafes"
              className="text-[11px] font-semibold text-espresso/60 underline-offset-2 transition hover:text-espresso hover:underline dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
            >
              Browse the directory
            </Link>
          </div>
          <div className="mt-4">
            <OfflineSavedCafes />
          </div>
        </section>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <section className="rounded-2xl border border-espresso/10 bg-white p-5 shadow-xs dark:border-white/14 dark:bg-[#1c1612]">
            <div className="flex items-center gap-2">
              <Bookmark className="size-4 text-caramel dark:text-amber-400" />
              <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                Still works offline
              </h2>
            </div>
            <ul className="mt-4 space-y-3.5">
              {STILL_WORKS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex gap-3">
                    <Icon className="mt-0.5 size-4 shrink-0 text-caramel dark:text-amber-400" />
                    <div>
                      <p className="text-xs font-bold text-espresso dark:text-[#f5efe6]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-espresso/60 dark:text-[#b8a998]">
                        {item.body}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="rounded-2xl border border-espresso/10 bg-white p-5 shadow-xs dark:border-white/14 dark:bg-[#1c1612]">
            <div className="flex items-center gap-2">
              <WifiOff className="size-4 text-espresso/45 dark:text-[#b8a998]/70" />
              <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                Needs a connection
              </h2>
            </div>
            <ul className="mt-4 space-y-3.5">
              {NEEDS_CONNECTION.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.label}
                    className="flex items-start gap-3 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]"
                  >
                    <Icon className="mt-0.5 size-4 shrink-0 text-espresso/35 dark:text-[#b8a998]/55" />
                    {item.label}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <section className="mt-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-espresso/45 dark:text-[#b8a998]/75">
            Cached pages
          </p>
          <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
            {CACHED_PAGES.map((page) => {
              const Icon = page.icon;
              return (
                <Link
                  key={page.href}
                  href={page.href}
                  className="flex items-center gap-3 rounded-xl border border-espresso/10 bg-white px-4 py-3 transition hover:border-espresso/25 hover:bg-stone-50 dark:border-white/14 dark:bg-[#1c1612] dark:hover:border-white/28 dark:hover:bg-[#251d17]"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-100/70 text-caramel dark:bg-amber-400/15 dark:text-amber-400">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-espresso dark:text-[#f5efe6]">
                      {page.label}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-espresso/55 dark:text-[#b8a998]">
                      {page.detail}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <p className="mt-8 flex items-start gap-2 rounded-xl border border-espresso/10 bg-white/70 px-3.5 py-3 text-[11px] leading-5 text-espresso/60 dark:border-white/12 dark:bg-[#1c1612]/80 dark:text-[#b8a998]">
          <Info className="mt-0.5 size-3.5 shrink-0 text-caramel dark:text-amber-400" />
          Only curated cafe pages can be prepared for offline viewing. Saved
          OpenStreetMap spots keep their names and addresses here, but their
          live map details return when you&apos;re back online.
        </p>
      </div>
    </div>
  );
}
