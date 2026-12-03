import type { Metadata } from "next";
import Link from "next/link";
import { Compass, LocateFixed } from "lucide-react";
import AllCafesDirectory from "@/components/all-cafes-directory";
import DitherBackground from "@/components/dither-background";
import { getPublishedCafes } from "@/lib/queries";

export const metadata: Metadata = {
  title: "All Cafés",
  description:
    "Browse cafes across Makati, BGC, Quezon City, Taft, Dasmariñas, and Cebu IT Park on KapeWhere.",
};

export default async function AllCafesPage() {
  const cafes = await getPublishedCafes();

  return (
    <>
      <section className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/80">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto flex max-w-6xl flex-col gap-5 px-4 pb-8 pt-8 sm:pb-10 sm:pt-11 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-bold leading-[1.06] tracking-[-0.025em] text-espresso sm:text-5xl">
              Philippine cafe directory
            </h1>
            <p className="mt-2.5 max-w-[54ch] text-sm leading-6 text-espresso/75 sm:text-base sm:leading-7">
              Browse work-rated listings and live OpenStreetMap coffee spots by
              district, check Manila opening hours, and jump straight into
              walking directions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/explore?locate=1"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
            >
              <LocateFixed
                className="size-3.5 text-amber-300"
                aria-hidden="true"
              />
              Find near me
            </Link>
            <Link
              href="/explore"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-espresso/20 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/40"
            >
              <Compass className="size-3.5 text-caramel" aria-hidden="true" />
              Open live map
            </Link>
          </div>
        </div>
      </section>

      <AllCafesDirectory cafes={cafes} />
    </>
  );
}
