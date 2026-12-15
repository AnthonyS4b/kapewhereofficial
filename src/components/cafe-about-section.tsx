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
      className={`border-t border-espresso/10 pt-5 dark:border-white/10 lg:rounded-xl lg:border lg:border-espresso/14 lg:bg-white lg:p-6 lg:dark:border-white/14 lg:dark:bg-[#1c1612] ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="font-display text-xl font-semibold leading-tight text-espresso dark:text-[#f5efe6]"
          >
            About
          </h2>
          <p className="mt-0.5 text-xs text-espresso/65 dark:text-[#b8a998]">
            What this place is like
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-espresso/65 dark:text-[#b8a998]/85">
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
        <ul className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
          {about.highlights.map((highlight, index) => (
            <li
              key={highlight}
              className="flex items-center gap-2 text-xs font-medium text-espresso/65 dark:text-[#b8a998]"
            >
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className="size-1 rounded-full bg-espresso/20 dark:bg-white/25"
                />
              )}
              {highlight}
            </li>
          ))}
        </ul>
      )}

      {!about.hasContent && (
        <div className="mt-3">
          <p className="text-sm font-semibold text-espresso dark:text-[#f5efe6]">
            No About yet
          </p>
          <p className="mt-1 text-xs leading-relaxed text-espresso/65 dark:text-[#b8a998]">
            Know this place? Share a short description, what to order, or what
            the space is like.
          </p>
          {suggestHref && (
            <Link
              href={suggestHref}
              className="mt-2 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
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
