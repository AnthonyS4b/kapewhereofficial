import type { Metadata } from "next";
import Link from "next/link";
import {
  Bookmark,
  Clock,
  Compass,
  MapPin,
  Navigation,
  Plus,
  ShieldCheck,
} from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import DitherBackground from "@/components/dither-background";

export const metadata: Metadata = {
  title: "About",
  description:
    "How KapeWhere helps you find open cafes, walking routes, and neighborhood coffee spots across the Philippines.",
};

const HIGHLIGHTS = [
  {
    icon: Clock,
    title: "Live open-now status",
    body: "OpenStreetMap opening hours are parsed against local Philippine time (Asia/Manila) so you know if a spot is actually open before leaving.",
  },
  {
    icon: Navigation,
    title: "Turn-by-turn routes",
    body: "Interactive walking and driving directions powered by Valhalla routing (with OSRM fallback) and step-by-step map sync.",
  },
  {
    icon: Bookmark,
    title: "Cloud shortlist with Google",
    body: "Browse everything freely as a guest, or sign in with Google to bookmark spots across devices and track suggested cafe edits.",
  },
  {
    icon: ShieldCheck,
    title: "Spam-free community updates",
    body: "New cafe submissions and schedule fixes require a Google account and moderator review before updating the public directory.",
  },
] as const;

export default function AboutPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-espresso/10">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto max-w-4xl px-4 pb-10 pt-10 sm:pb-12 sm:pt-14">
          <div className="inline-flex items-center gap-2 rounded-full border border-espresso/15 bg-white/80 px-3 py-1 text-[11px] font-semibold text-espresso/75 backdrop-blur">
            <BrandLogo variant="mark" alt="" className="h-4 w-auto" />
            About KapeWhere
          </div>
          <h1 className="mt-4 font-display text-4xl font-bold leading-tight tracking-tight text-espresso sm:text-5xl">
            Built so a coffee trip isn&apos;t a guessing game.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-espresso/70">
            KapeWhere is a student-built beta for finding coffee spots around
            you across the Philippines — whether you&apos;re grabbing a quick
            espresso, meeting friends, or settling in for a few hours.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-8 sm:py-10">
        <div className="grid gap-4 sm:grid-cols-2">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-espresso/10 bg-white p-5 shadow-xs"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-amber-100/80 text-caramel">
                  <Icon className="size-5" />
                </span>
                <h2 className="mt-3.5 font-display text-lg font-bold text-espresso">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-espresso/70">
                  {item.body}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-6 rounded-2xl border border-espresso/10 bg-white p-6 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
            Open data &amp; maps
          </p>
          <h2 className="mt-1.5 font-display text-xl font-semibold text-espresso">
            Powered by open community geography
          </h2>
          <p className="mt-2 text-sm leading-6 text-espresso/70">
            Map tiles come from OpenFreeMap &amp; OpenMapTiles, cafe POIs from
            OpenStreetMap (via Nominatim and Overpass), and routes from
            Valhalla / OpenStreetMap routing. Because open map data can miss a
            newly opened cafe or holiday schedule, community suggestions help
            fill the gaps.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/explore"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-espresso px-5 text-sm font-semibold text-cream shadow-sm transition hover:bg-espresso/90"
          >
            <Compass className="size-4 text-amber-300" />
            Explore map
          </Link>
          <Link
            href="/cafes"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-espresso/15 bg-white px-5 text-sm font-semibold text-espresso transition hover:border-espresso/30"
          >
            <MapPin className="size-4 text-caramel" />
            Browse All Cafés
          </Link>
          <Link
            href="/suggest"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-espresso/15 bg-white px-5 text-sm font-semibold text-espresso transition hover:border-espresso/30"
          >
            <Plus className="size-4 text-caramel" />
            Suggest a cafe
          </Link>
        </div>
      </section>
    </>
  );
}
