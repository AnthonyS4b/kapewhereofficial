import Link from "next/link";
import { ArrowUpRight, MapPin, Sparkles } from "lucide-react";
import type { CafeAbout } from "@/lib/cafe-about";

export function CafeAboutSection({
  about,
  suggestHref,
  headingId = "cafe-about-heading",
  className = "",
}: {
  about: CafeAbout;
  suggestHref?: string;
  headingId?: string;
  className?: string;
}) {
  const sourceLabel =
    about.source === "osm" ? "OpenStreetMap" : "KapeWhere listing";
  const SourceIcon = about.source === "osm" ? MapPin : Sparkles;

  return (
    <section
      aria-labelledby={headingId}
      className={`rounded-xl border border-espresso/14 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612] sm:p-6 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="font-display text-xl font-semibold leading-tight text-espresso dark:text-[#f5efe6]"
          >
            About
          </h2>
          <p className="mt-0.5 text-xs text-espresso/60 dark:text-[#b8a998]">
            What this place is like
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-espresso/12 bg-stone-50 px-2 py-1 text-[10px] font-semibold text-espresso/60 dark:border-white/14 dark:bg-[#251d17] dark:text-[#b8a998]">
          <SourceIcon className="size-3" aria-hidden="true" />
          {sourceLabel}
        </span>
      </div>

      {about.intro && (
        <p className="mt-3 max-w-2xl text-sm leading-7 text-espresso/70 dark:text-[#b8a998]">
          {about.intro}
        </p>
      )}

      {about.sentences.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {about.sentences.map((sentence) => (
            <p
              key={sentence}
              className="max-w-2xl text-sm leading-7 text-espresso/70 dark:text-[#b8a998]"
            >
              {sentence}
            </p>
          ))}
        </div>
      )}

      {about.highlights.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {about.highlights.map((highlight) => (
            <li
              key={highlight}
              className="rounded-md border border-espresso/10 bg-[#faf7f2] px-2.5 py-1 text-[11px] font-medium text-espresso/75 dark:border-white/10 dark:bg-[#251d17] dark:text-[#b8a998]"
            >
              {highlight}
            </li>
          ))}
        </ul>
      )}

      {!about.hasContent && (
        <div className="mt-3 rounded-lg border border-dashed border-espresso/18 bg-[#faf7f2]/70 p-4 dark:border-white/16 dark:bg-[#211a14]">
          <p className="text-sm font-semibold text-espresso dark:text-[#f5efe6]">
            No About yet
          </p>
          <p className="mt-1 text-xs leading-relaxed text-espresso/60 dark:text-[#b8a998]">
            Know this place? Share a short description, what to order, or what
            the space is like.
          </p>
          {suggestHref && (
            <Link
              href={suggestHref}
              className="mt-2.5 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
            >
              Add details
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
