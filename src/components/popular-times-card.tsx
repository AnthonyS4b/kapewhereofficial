"use client";

import { useMemo, useState } from "react";
import { Info } from "lucide-react";
import type { BusinessSchedule } from "@/lib/nearby";
import {
  buildPopularTimes,
  defaultPopularDayIndex,
  type PopularDay,
} from "@/lib/popular-times";

const AXIS_LABELS = [
  "12 AM",
  "3 AM",
  "6 AM",
  "9 AM",
  "12 PM",
  "3 PM",
  "6 PM",
  "9 PM",
] as const;

function barTone(day: PopularDay, hour: number, isNow: boolean): string {
  if (day.isClosed) return "bg-espresso/[0.06] dark:bg-white/[0.06]";
  if (isNow) return "bg-espresso dark:bg-amber-300";
  if (day.peakHour === hour) return "bg-caramel dark:bg-amber-400";
  return "bg-caramel/40 dark:bg-amber-400/40";
}

export function PopularTimesCard({
  schedule,
  seed,
  now = null,
  className = "",
}: {
  schedule: BusinessSchedule | null;
  /** Stable id (café id or slug) so the estimate never changes per render. */
  seed: string;
  now?: Date | null;
  className?: string;
}) {
  const times = useMemo(
    () => buildPopularTimes(schedule, seed, now),
    [now, schedule, seed],
  );
  const [dayOverride, setDayOverride] = useState<number | null>(null);

  const selectedIndex = dayOverride ?? defaultPopularDayIndex(times);
  const day =
    times.days.find((candidate) => candidate.dayIndex === selectedIndex) ??
    times.days[0];

  if (!day) return null;

  const showNow = day.isToday;

  return (
    <section
      aria-labelledby="popular-times-heading"
      className={`rounded-xl border border-espresso/14 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612] sm:p-6 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="popular-times-heading"
              className="font-display text-xl font-semibold leading-tight text-espresso dark:text-[#f5efe6]"
            >
              Popular times
            </h2>
            <span className="rounded-full border border-espresso/15 bg-[#f4efe6] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-espresso/65 dark:border-white/16 dark:bg-[#251d17] dark:text-[#b8a998]">
              Estimated
            </span>
          </div>
          <p className="mt-1 text-xs text-espresso/60 dark:text-[#b8a998]">
            A typical week, hour by hour
          </p>
        </div>

        <span
          className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
          title="Estimated from opening hours and typical café patterns — not live visits."
        >
          <Info className="size-3 shrink-0" aria-hidden="true" />
          Not live
        </span>
      </div>

      <div
        role="group"
        aria-label="Choose a day"
        className="mt-4 grid grid-cols-7 gap-1 rounded-lg border border-espresso/10 bg-stone-50 p-1 dark:border-white/10 dark:bg-[#251d17]"
      >
        {times.days.map((candidate) => {
          const active = candidate.dayIndex === selectedIndex;
          return (
            <button
              key={candidate.dayIndex}
              type="button"
              aria-pressed={active}
              onClick={() => setDayOverride(candidate.dayIndex)}
              className={`relative inline-flex h-10 flex-col items-center justify-center rounded-md text-[11px] font-semibold transition touch-manipulation sm:h-8 ${
                active
                  ? "bg-white text-espresso shadow-xs ring-1 ring-espresso/10 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:ring-white/15"
                  : "text-espresso/55 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
              }`}
            >
              {candidate.shortName}
              <span
                className={`mt-0.5 h-1 w-1 rounded-full ${
                  candidate.isToday
                    ? "bg-caramel dark:bg-amber-400"
                    : "bg-transparent"
                }`}
                aria-hidden="true"
              />
              <span className="sr-only">
                {candidate.dayName}
                {candidate.isToday ? ", today" : ""}
                {candidate.isClosed ? ", closed" : ""}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        <div
          role="img"
          aria-label={`${day.dayName}: ${day.summary}. ${day.hoursLabel}. Bars show estimated busyness for each hour.`}
          className="relative"
        >
          <div className="relative flex h-32 items-end gap-[2px] border-b border-espresso/10 pb-px dark:border-white/10 sm:h-40">
            {day.hours.map((entry) => {
              const isNow = showNow && entry.hour === times.currentHour;
              return (
                <div
                  key={entry.hour}
                  title={`${entry.hour % 12 || 12}${entry.hour >= 12 ? " PM" : " AM"} · ${
                    entry.level > 0 ? `about ${entry.level}% busy` : "closed"
                  }`}
                  aria-hidden="true"
                  className="flex h-full flex-1 items-end"
                >
                  <span
                    style={{ height: `${Math.max(entry.level, 2)}%` }}
                    className={`w-full rounded-t-[3px] transition-[height] duration-300 motion-reduce:transition-none ${barTone(day, entry.hour, isNow)}`}
                  />
                </div>
              );
            })}

            {showNow && (
              <span
                aria-hidden="true"
                style={{
                  left: `${((times.currentHour + 0.5) / 24) * 100}%`,
                }}
                className="pointer-events-none absolute -top-1 bottom-0 w-px -translate-x-1/2 bg-espresso/70 dark:bg-amber-300/70"
              >
                <span className="absolute -top-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-espresso dark:bg-amber-300" />
              </span>
            )}
          </div>

          <div className="mt-1.5 grid grid-cols-8 font-mono text-[9px] font-medium text-espresso/45 dark:text-[#b8a998]/70">
            {AXIS_LABELS.map((label) => (
              <span key={label} className="text-center">
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-espresso/8 pt-3 dark:border-white/8">
          <p className="text-xs font-semibold text-espresso dark:text-[#f5efe6]">
            {day.isToday ? "Today" : day.dayName}
            <span className="ml-1.5 font-normal text-espresso/55 dark:text-[#b8a998]">
              {day.hoursLabel}
            </span>
          </p>
          <p
            className={`text-xs font-medium ${
              day.isClosed
                ? "text-espresso/50 dark:text-[#b8a998]"
                : "text-caramel-ink dark:text-amber-400"
            }`}
          >
            {day.summary}
          </p>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-espresso/50 dark:text-[#b8a998]/85">
        {times.usesTypicalHours
          ? "Hours aren't listed yet, so this uses typical café hours. It's an estimate, not live foot traffic."
          : "Estimated from opening hours and typical café patterns — not live foot traffic."}
      </p>
    </section>
  );
}
