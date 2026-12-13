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
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="line-clamp-2 font-display text-sm font-bold leading-snug text-espresso group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400">
            {item.name}
          </p>
          {area && (
            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
              <MapPin
                className="size-3 shrink-0 text-espresso/40 dark:text-[#b8a998]/70"
                aria-hidden="true"
              />
              <span className="truncate">{area}</span>
            </p>
          )}
        </div>
        {item.matchLabel && (
          <span className="shrink-0 rounded-full border border-espresso/10 bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-espresso/60 dark:border-white/12 dark:bg-[#251d17] dark:text-[#b8a998]">
            {item.matchLabel}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
        {distance && (
          <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-espresso/70 dark:text-[#f5efe6]/85">
            <Navigation
              className="size-3 shrink-0 text-caramel dark:text-amber-400"
              aria-hidden="true"
            />
            {distance}
          </span>
        )}
        {item.hoursSummary && (
          <span className="inline-flex min-w-0 items-center gap-1 text-espresso/55 dark:text-[#b8a998]">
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
        <ArrowUpRight
          className="ml-auto size-3.5 shrink-0 text-espresso/35 transition group-hover:text-caramel-ink dark:text-[#b8a998]/60 dark:group-hover:text-amber-400"
          aria-hidden="true"
        />
      </div>
    </>
  );
}

const CARD_CLASS =
  "group flex min-h-11 flex-col justify-between rounded-xl border border-espresso/12 bg-[#faf7f2]/80 p-3.5 text-left transition hover:border-caramel/45 hover:bg-white dark:border-white/12 dark:bg-[#211a14] dark:hover:border-amber-400/45 dark:hover:bg-[#251d17]";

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
      className={`rounded-xl border border-espresso/14 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612] sm:p-6 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="font-display text-xl font-semibold leading-tight text-espresso dark:text-[#f5efe6]"
          >
            {title}
          </h2>
          <p className="mt-1 text-xs text-espresso/60 dark:text-[#b8a998]">
            {subtitle}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-espresso/12 bg-stone-50 px-2 py-1 font-mono text-[10px] font-semibold text-espresso/55 dark:border-white/14 dark:bg-[#251d17] dark:text-[#b8a998]">
          {items.length} {items.length === 1 ? "spot" : "spots"}
        </span>
      </div>

      <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          if (item.kind === "curated" && item.slug) {
            return (
              <li key={item.id}>
                <Link href={`/cafes/${item.slug}`} className={CARD_CLASS}>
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
                  className={`${CARD_CLASS} w-full touch-manipulation`}
                >
                  <CardBody item={item} />
                </button>
              </li>
            );
          }

          return (
            <li key={item.id}>
              <div className={CARD_CLASS}>
                <CardBody item={item} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
