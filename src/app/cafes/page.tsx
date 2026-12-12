import type { Metadata } from "next";
import Link from "next/link";
import { Compass, LocateFixed } from "lucide-react";
import AllCafesDirectory from "@/components/all-cafes-directory";
import CorridorDirectory from "@/components/corridor-directory";
import DitherBackground from "@/components/dither-background";
import { getPublishedCafes } from "@/lib/queries";

export const metadata: Metadata = {
  title: "All Cafés",
  description:
    "Browse live OpenStreetMap coffee spots across 18 Philippine areas in Metro Manila, Luzon, Visayas, and Mindanao.",
};

export default async function AllCafesPage() {
  const cafes = await getPublishedCafes();

  return (
    <>
      <section className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/80 dark:border-white/12 dark:bg-[#191410]/85">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto flex max-w-6xl flex-col gap-5 px-4 pb-8 pt-8 sm:pb-10 sm:pt-11 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-bold leading-[1.06] tracking-[-0.025em] text-espresso dark:text-[#f5efe6] sm:text-5xl">
              Philippine cafe directory
            </h1>
            <p className="mt-2.5 max-w-[54ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998] sm:text-base sm:leading-7">
              Browse live OpenStreetMap coffee spots by district, check Manila
              opening hours, and see where work-friendly specs are being
              verified.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/explore?locate=1"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
            >
              <LocateFixed
                className="size-3.5 text-amber-300 dark:text-[#14100d]"
                aria-hidden="true"
              />
              Find near me
            </Link>
            <Link
              href="/explore"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-espresso/20 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/40 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30"
            >
              <Compass className="size-3.5 text-caramel dark:text-amber-400" aria-hidden="true" />
              Open live map
            </Link>
          </div>
        </div>
      </section>

      <AllCafesDirectory cafes={cafes} />

      <section
        id="areas"
        className="scroll-mt-20 border-t border-espresso/15 bg-[#f3ede2]/60 dark:border-white/12 dark:bg-[#191410]/70"
      >
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-caramel-ink dark:text-amber-400">
              All areas
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-espresso dark:text-[#f5efe6] sm:text-3xl">
              Browse by area
            </h2>
            <p className="mt-2 text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
              Every card opens the live OpenStreetMap map. “Not yet rated” means
              no field-checked Wi-Fi, outlet, noise, or stay data has been
              published for that area yet.
            </p>
          </div>

          <CorridorDirectory />
        </div>
      </section>
    </>
  );
}
