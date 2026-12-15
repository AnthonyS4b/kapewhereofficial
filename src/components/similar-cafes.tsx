"use client";

import Link from "next/link";
import { ArrowUpRight, MapPin, Navigation } from "lucide-react";
import { formatDistance } from "@/lib/cafes";
import type { SimilarCafeItem } from "@/lib/similar-cafes";

function CardBody({ item }: { item: SimilarCafeItem }) {
  const area = item.area?.trim() || item.city?.trim() || null;
  const distance =
    item.distanceKm !== null ? formatDistance(item.distanceKm) : null;

  return (
    <>
      <div className="min-w-0">
        <p className="line-clamp-2 font-display text-sm font-bold leading-snug text-espresso group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400">
          {item.name}
        </p>
        {area && (
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-espresso/65 dark:text-[#b8a998]">
            <MapPin
              className="size-3 shrink-0 text-espresso/45 dark:text-[#b8a998]/70"
              aria-hidden="true"
            />
            <span className="truncate">{area}</span>
          </p>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:mt-3">
        {distance && (
          <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-espresso/75 dark:text-[#f5efe6]/85">
            <Navigation
              className="size-3 shrink-0 text-caramel dark:text-amber-400"
              aria-hidden="true"
            />
            {distance}
          </span>
        )}
        {item.hoursSummary && (
          <span className="inline-flex min-w-0 items-center gap-1 text-espresso/65 dark:text-[#b8a998]">
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ${
                item.openNow
                  ? "bg-emerald-600 dark:bg-emerald-400"
                  : "bg-stone-400 dark:bg-stone-500"
              }`}
            />
            <span className="truncate">{item.hoursSummary}</span>
          </span>
        )}
        {item.matchLabel && (
          <span className="truncate text-espresso/65 dark:text-[#b8a998]/85">
            {item.matchLabel}
          </span>
        )}
        <ArrowUpRight
          className="ml-auto size-3.5 shrink-0 text-espresso/30 transition group-hover:text-caramel-ink dark:text-[#b8a998]/50 dark:group-hover:text-amber-400"
          aria-hidden="true"
        />
      </div>
    </>
  );
}

const ROW_CLASS =
  "group flex min-h-11 w-full flex-col justify-between py-3 text-left transition sm:rounded-xl sm:bg-[#faf7f2]/80 sm:p-3.5 sm:hover:bg-[#f4efe6] dark:sm:bg-[#211a14] dark:sm:hover:bg-[#251d17]";

export function SimilarCafes({
  items,
  title = "You may also like",
  subtitle = "Similar cafés nearby, ranked by vibe, price, and distance.",
  headingId = "similar-cafes-heading",
  onSelect,
  className = "",
}: {
  items: readonly SimilarCafeItem[];
  title?: string;
  subtitle?: string;
  headingId?: string;
  onSelect?: (id: string) => void;
  className?: string;
}) {
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby={headingId}
      className={`border-t border-espresso/10 pt-5 dark:border-white/10 lg:rounded-xl lg:border lg:border-espresso/14 lg:bg-white lg:p-6 lg:dark:border-white/14 lg:dark:bg-[#1c1612] ${className}`}
    >
      <div className="min-w-0">
        <h2
          id={headingId}
          className="font-display text-xl font-semibold leading-tight text-espresso dark:text-[#f5efe6]"
        >
          {title}
        </h2>
        <p className="mt-0.5 text-xs text-espresso/65 dark:text-[#b8a998]">
          {subtitle}
        </p>
      </div>

      <ul className="mt-2 divide-y divide-espresso/10 dark:divide-white/10 sm:mt-4 sm:grid sm:grid-cols-2 sm:gap-3 sm:divide-y-0 lg:grid-cols-3">
        {items.map((item) => {
          if (item.kind === "curated" && item.slug) {
            return (
              <li key={item.id}>
                <Link href={`/cafes/${item.slug}`} className={ROW_CLASS}>
                  <CardBody item={item} />
                </Link>
              </li>
            );
          }

          if (onSelect) {
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`${ROW_CLASS} touch-manipulation`}
                >
                  <CardBody item={item} />
                </button>
              </li>
            );
          }

          return (
            <li key={item.id}>
              <div className={ROW_CLASS}>
                <CardBody item={item} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
