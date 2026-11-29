import type { Metadata } from "next";
import Link from "next/link";
import { Coffee } from "lucide-react";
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
      <section className="relative overflow-hidden border-b border-espresso/10">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto flex max-w-6xl flex-col gap-4 px-4 pb-8 pt-8 sm:flex-row sm:items-end sm:justify-between sm:pb-10 sm:pt-12">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
              Philippines cafe directory
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight text-espresso sm:text-5xl">
              All café &amp; districts
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-espresso/70 sm:text-base">
              Pick a coffee hub below to browse live spots, check who is open
              right now, or jump into the interactive map.
            </p>
          </div>
          <Link
            href="/explore?locate=1"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-espresso px-4 text-sm font-semibold text-cream shadow-sm transition hover:bg-espresso/90"
          >
            <Coffee className="size-4 text-amber-300" aria-hidden="true" />
            Find cafes near me
          </Link>
        </div>
      </section>

      <AllCafesDirectory cafes={cafes} />
    </>
  );
}
