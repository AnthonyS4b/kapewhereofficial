import type { Metadata } from "next";
import Link from "next/link";
import { Compass, Plus } from "lucide-react";
import DitherBackground from "@/components/dither-background";
import FaqExplorer from "@/components/faq-explorer";
import { FAQ_ITEMS } from "@/data/faq-items";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Answers to common questions about KapeWhere opening hours, the 5-point Work Score, 3-hour cafe stay budgets, walking routes, and contributing listings.",
};

export default function FaqPage() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_ITEMS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <section className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/80 dark:border-white/12 dark:bg-[#191410]/85">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto flex max-w-6xl flex-col gap-5 px-4 pb-8 pt-8 sm:pb-10 sm:pt-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-bold leading-[1.06] tracking-[-0.025em] text-espresso dark:text-[#f5efe6] sm:text-5xl">
              Frequently asked questions
            </h1>
            <p className="mt-2.5 max-w-[56ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998] sm:text-base sm:leading-7">
              Everything you need to know about live Manila schedules,
              OpenStreetMap pins, how the Work Score is calculated, and how
              community updates stay accurate.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/explore"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
            >
              <Compass className="size-3.5 text-amber-300 dark:text-[#14100d]" aria-hidden="true" />
              Open live map
            </Link>
            <Link
              href="/suggest"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-espresso/20 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/40 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30"
            >
              <Plus className="size-3.5 text-caramel dark:text-amber-400" aria-hidden="true" />
              Suggest a spot
            </Link>
          </div>
        </div>
      </section>

      <FaqExplorer />
    </>
  );
}
