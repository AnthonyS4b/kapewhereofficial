import { Clock } from "lucide-react";
import type { BusinessSchedule, OsmOpenState } from "@/lib/nearby";

const INDICATOR_TONE: Record<
  OsmOpenState,
  { ring: string; dot: string; todayPill: string }
> = {
  open: {
    ring: "bg-emerald-100",
    dot: "bg-emerald-600",
    todayPill: "bg-emerald-100 text-emerald-900",
  },
  closed: {
    ring: "bg-rose-100",
    dot: "bg-rose-500",
    todayPill: "bg-rose-100 text-rose-900",
  },
  unavailable: {
    ring: "bg-stone-100",
    dot: "bg-stone-400",
    todayPill: "bg-stone-200 text-stone-700",
  },
  unknown: {
    ring: "bg-amber-100",
    dot: "bg-amber-500",
    todayPill: "bg-amber-100 text-amber-900",
  },
};

export function BusinessHoursCard({
  schedule,
  headingId = "business-hours-heading",
}: {
  schedule: BusinessSchedule;
  /**
   * Unique heading id. Override when the card is rendered more than once on a
   * page (for example, a mobile and a desktop placement) to avoid duplicate ids.
   */
  headingId?: string;
}) {
  const tone = INDICATOR_TONE[schedule.status.state];
  const countdownTone = schedule.isClosingSoon
    ? "border-amber-200 bg-amber-50 text-amber-950"
    : schedule.status.state === "open"
      ? "border-emerald-200 bg-emerald-50/75 text-emerald-950"
      : "border-espresso/12 bg-[#faf7f2] text-espresso/80";

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-espresso/14 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-espresso/60 dark:text-[#b8a998]">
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

      {schedule.days && schedule.days.length > 0 && (
        <div className="mt-4 border-t border-espresso/10 pt-3 dark:border-white/10">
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
                    row.isToday ? "text-espresso dark:text-[#f5efe6]" : "text-espresso/60 dark:text-[#b8a998]"
                  }`}
                >
                  <span>{row.dayName}</span>
                  {row.isToday && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${tone.todayPill}`}
                    >
                      Today
                    </span>
                  )}
                </span>
                <span
                  className={`text-right tabular-nums ${
                    row.isClosed
                      ? "font-medium text-espresso/45 dark:text-[#b8a998]/60"
                      : "font-semibold text-espresso dark:text-[#f5efe6]"
                  }`}
                >
                  {row.hoursText}
                </span>
              </li>
            ))}
          </ul>

          {schedule.holidayNote && (
            <p className="mt-2.5 text-[11px] text-espresso/55 dark:text-[#b8a998]">
              {schedule.holidayNote}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
