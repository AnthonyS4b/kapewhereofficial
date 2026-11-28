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

export function BusinessHoursCard({ schedule }: { schedule: BusinessSchedule }) {
  const tone = INDICATOR_TONE[schedule.status.state];

  return (
    <section
      aria-labelledby="business-hours-heading"
      className="rounded-2xl border border-espresso/10 bg-white p-5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-espresso/55">
            Business hours
          </p>
          <h2
            id="business-hours-heading"
            className="mt-1 font-display text-2xl font-bold leading-tight text-espresso"
          >
            {schedule.status.label}
          </h2>
          <p className="mt-1 text-xs text-espresso/65">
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

      {schedule.days && schedule.days.length > 0 && (
        <div className="mt-4 border-t border-espresso/10 pt-3">
          <ul className="space-y-0.5 text-xs">
            {schedule.days.map((row) => (
              <li
                key={row.dayIndex}
                className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 ${
                  row.isToday
                    ? "bg-[#f4efe6] font-semibold text-espresso"
                    : "border-b border-espresso/6 last:border-b-0"
                }`}
              >
                <span
                  className={`flex items-center gap-2 ${
                    row.isToday ? "text-espresso" : "text-espresso/60"
                  }`}
                >
                  <span>{row.dayName}</span>
                  {row.isToday && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${tone.todayPill}`}
                    >
                      Today
                    </span>
                  )}
                </span>
                <span
                  className={`text-right tabular-nums ${
                    row.isClosed
                      ? "font-medium text-espresso/45"
                      : "font-semibold text-espresso"
                  }`}
                >
                  {row.hoursText}
                </span>
              </li>
            ))}
          </ul>

          {schedule.holidayNote && (
            <p className="mt-2.5 text-[11px] text-espresso/55">
              {schedule.holidayNote} (from OpenStreetMap).
            </p>
          )}
        </div>
      )}
    </section>
  );
}
