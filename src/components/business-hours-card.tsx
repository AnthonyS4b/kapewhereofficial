import { ChevronDown, Clock } from "lucide-react";
import type { BusinessSchedule, OsmOpenState } from "@/lib/nearby";

const INDICATOR_TONE: Record<
  OsmOpenState,
  { ring: string; dot: string; todayPill: string }
> = {
  open: {
    ring: "bg-emerald-100 dark:bg-emerald-500/15",
    dot: "bg-emerald-600 dark:bg-emerald-400",
    todayPill:
      "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  closed: {
    ring: "bg-rose-100 dark:bg-rose-500/15",
    dot: "bg-rose-500 dark:bg-rose-400",
    todayPill:
      "bg-rose-100 text-rose-900 dark:bg-rose-500/15 dark:text-rose-300",
  },
  unavailable: {
    ring: "bg-stone-100 dark:bg-white/10",
    dot: "bg-stone-400 dark:bg-stone-500",
    todayPill:
      "bg-stone-200 text-stone-700 dark:bg-white/10 dark:text-[#b8a998]",
  },
  unknown: {
    ring: "bg-amber-100 dark:bg-amber-500/15",
    dot: "bg-amber-500 dark:bg-amber-400",
    todayPill:
      "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300",
  },
};

export function BusinessHoursCard({
  schedule,
  headingId = "business-hours-heading",
  variant = "card",
  collapsible = false,
  defaultOpen = false,
}: {
  schedule: BusinessSchedule;
  /**
   * Unique heading id. Override when the card is rendered more than once on a
   * page (for example, a mobile and a desktop placement) to avoid duplicate ids.
   */
  headingId?: string;
  /** Flat sections sit directly on the page on mobile and become cards on desktop. */
  variant?: "card" | "flat";
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const tone = INDICATOR_TONE[schedule.status.state];
  const countdownTone = schedule.isClosingSoon
    ? "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
    : schedule.status.state === "open"
      ? "border-emerald-200 bg-emerald-50/75 text-emerald-950 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200"
      : "border-espresso/12 bg-[#faf7f2] text-espresso/80 dark:border-white/12 dark:bg-[#251d17] dark:text-[#b8a998]";
  const shellClass =
    variant === "flat"
      ? "border-t border-espresso/10 pt-5 dark:border-white/10 lg:rounded-xl lg:border lg:border-espresso/14 lg:bg-white lg:p-5 lg:dark:border-white/14 lg:dark:bg-[#1c1612]"
      : "rounded-xl border border-espresso/14 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612]";

  const dayList =
    schedule.days && schedule.days.length > 0 ? (
      <>
        <ul className="space-y-0.5 text-xs">
          {schedule.days.map((row) => (
            <li
              key={row.dayIndex}
              className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 ${
                row.isToday
                  ? "bg-[#f4efe6] font-semibold text-espresso dark:bg-[#251d17] dark:text-[#f5efe6]"
                  : "border-b border-espresso/6 last:border-b-0 dark:border-white/6"
              }`}
            >
              <span
                className={`flex items-center gap-2 ${
                  row.isToday
                    ? "text-espresso dark:text-[#f5efe6]"
                    : "text-espresso/65 dark:text-[#b8a998]"
                }`}
              >
                <span>{row.dayName}</span>
                {row.isToday && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${tone.todayPill}`}
                  >
                    Today
                  </span>
                )}
              </span>
              <span
                className={`text-right tabular-nums ${
                  row.isClosed
                    ? "font-medium text-espresso/65 dark:text-[#b8a998]/70"
                    : "font-semibold text-espresso dark:text-[#f5efe6]"
                }`}
              >
                {row.hoursText}
              </span>
            </li>
          ))}
        </ul>

        {schedule.holidayNote && (
          <p className="mt-2.5 text-xs text-espresso/65 dark:text-[#b8a998]">
            {schedule.holidayNote}
          </p>
        )}
      </>
    ) : null;

  return (
    <section aria-labelledby={headingId} className={shellClass}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-espresso/65 dark:text-[#b8a998]">
            Manila schedule
          </p>
          <h2
            id={headingId}
            className="mt-0.5 font-display text-2xl font-bold leading-tight text-espresso dark:text-[#f5efe6]"
          >
            {schedule.status.label}
          </h2>
          <p className="mt-1 text-xs text-espresso/65 dark:text-[#b8a998]">
            {schedule.todaySummary}
          </p>
        </div>

        <span
          aria-hidden="true"
          className={`grid size-7 shrink-0 place-items-center rounded-full ${tone.ring}`}
        >
          <span className={`size-2.5 rounded-full ${tone.dot}`} />
        </span>
      </div>

      {schedule.transitionNote && (
        <div
          className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${countdownTone}`}
        >
          <Clock className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
          <span>{schedule.transitionNote}</span>
        </div>
      )}

      {dayList &&
        (collapsible ? (
          <details
            open={defaultOpen}
            className="group mt-4 border-t border-espresso/10 pt-3 dark:border-white/10"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1 text-xs font-semibold text-espresso/70 transition hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6] [&::-webkit-details-marker]:hidden">
              <span>Weekly hours</span>
              <ChevronDown
                className="size-4 shrink-0 transition group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-1.5">{dayList}</div>
          </details>
        ) : (
          <div className="mt-4 border-t border-espresso/10 pt-3 dark:border-white/10">
            {dayList}
          </div>
        ))}
    </section>
  );
}
