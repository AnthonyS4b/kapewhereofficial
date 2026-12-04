import type { Metadata } from "next";
import Link from "next/link";
import { Compass, Plus } from "lucide-react";
import BlogIndex from "@/components/blog-index";
import DitherBackground from "@/components/dither-background";

export const metadata: Metadata = {
  title: "Blog & Field Notes",
  description:
    "Practical guides on Philippine study cafes, opening hours, walking routes, and how KapeWhere scores work-friendly coffee shops.",
};

export default function BlogPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/80 dark:border-white/12 dark:bg-[#191410]/85">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto flex max-w-6xl flex-col gap-5 px-4 pb-8 pt-8 sm:pb-10 sm:pt-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-bold leading-[1.06] tracking-[-0.025em] text-espresso dark:text-[#f5efe6] sm:text-5xl">
              Field notes for cafe work
            </h1>
            <p className="mt-2.5 max-w-[54ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998] sm:text-base sm:leading-7">
              Guides on choosing reliable study spots across the Philippines,
              reading live opening hours, and navigating coffee corridors on
              foot.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/explore"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
            >
              <Compass className="size-3.5 text-amber-300 dark:text-[#14100d]" />
              Open live map
            </Link>
            <Link
              href="/suggest"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-espresso/20 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/40 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30"
            >
              <Plus className="size-3.5 text-caramel dark:text-amber-400" />
              Suggest a spot
            </Link>
          </div>
        </div>
      </section>

      <BlogIndex />
    </>
  );
}
