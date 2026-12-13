import { getManilaClock } from "@/lib/cafes";
import type { BusinessSchedule, DayScheduleRow } from "@/lib/nearby";

/**
 * Popular times are an estimate, not live foot traffic. No visitor-count data
 * is collected per hour, so this module builds a deterministic weekly curve
 * from the café's real opening windows plus a typical coffee-shop pattern.
 *
 * The shape is intentionally stable for a given café: the same spot always
 * renders the same week. Only opening hours, weekday, and a hash of the café id
 * feed into it.
 */

export interface PopularHour {
  hour: number;
  /** 0 (closed/empty) to 100 (busiest). */
  level: number;
}

export interface PopularDay {
  dayIndex: number;
  dayName: string;
  shortName: string;
  isToday: boolean;
  isClosed: boolean;
  hours: PopularHour[];
  peakHour: number | null;
  peakLevel: number;
  hoursLabel: string;
  summary: string;
}

export interface PopularTimes {
  days: PopularDay[];
  /** True when the café has no listed hours and a typical week is shown. */
  usesTypicalHours: boolean;
  currentDayIndex: number;
  currentHour: number;
}

const SHORT_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const MONDAY_FIRST_DAYS = [
  { index: 1, name: "Monday" },
  { index: 2, name: "Tuesday" },
  { index: 3, name: "Wednesday" },
  { index: 4, name: "Thursday" },
  { index: 5, name: "Friday" },
  { index: 6, name: "Saturday" },
  { index: 0, name: "Sunday" },
] as const;

/**
 * A typical Philippine coffee-shop day: slow mornings, a lunch bump, and an
 * afternoon work/study peak before tapering off in the evening.
 */
const BASE_CURVE = [
  4, 2, 1, 1, 2, 5, 14, 30, 48, 58, 66, 73, 76, 80, 88, 92, 84, 73, 64, 55,
  45, 34, 22, 11,
];

const WEEKDAY_FACTOR: Record<number, number> = {
  0: 1.06, // Sunday
  1: 0.84, // Monday
  2: 0.88,
  3: 0.92,
  4: 0.96,
  5: 1.04, // Friday
  6: 1.12, // Saturday
};

const TYPICAL_OPEN_MINUTES = 7 * 60 + 30;
const TYPICAL_CLOSE_MINUTES = 21 * 60;

interface ResolvedDay {
  dayIndex: number;
  dayName: string;
  isToday: boolean;
  isClosed: boolean;
  windows: Array<{ start: number; end: number }> | null;
}

function hashUnit(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

export function formatPopularHour(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const suffix = normalized >= 12 ? "PM" : "AM";
  const display = normalized % 12 || 12;
  return `${display} ${suffix}`;
}

function formatClock(minutes: number): string {
  const normalized = ((minutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const suffix = hour >= 12 ? "PM" : "AM";
  const display = hour % 12 || 12;
  return minute === 0
    ? `${display} ${suffix}`
    : `${display}:${minute.toString().padStart(2, "0")} ${suffix}`;
}

function isOpenAt(minutes: number, windows: ResolvedDay["windows"]): boolean {
  if (!windows) return false;
  for (const window of windows) {
    if (window.start === window.end) continue;
    if (window.start <= window.end) {
      if (minutes >= window.start && minutes < window.end) return true;
    } else if (minutes >= window.start || minutes < window.end) {
      return true;
    }
  }
  return false;
}

function describeWindows(windows: ResolvedDay["windows"]): string {
  if (!windows || windows.length === 0) return "Closed";
  if (
    windows.some((window) => window.start === 0 && window.end === 24 * 60)
  ) {
    return "Open 24 hours";
  }

  const sorted = [...windows].sort((a, b) => a.start - b.start);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (sorted.length === 1) {
    return `${formatClock(first.start)}–${formatClock(first.end)}`;
  }
  return `${formatClock(first.start)}–${formatClock(last.end)} (split shift)`;
}

function resolveDays(
  schedule: BusinessSchedule | null,
): { days: ResolvedDay[]; usesTypicalHours: boolean } {
  const rows: DayScheduleRow[] | null = schedule?.days ?? null;
  const hasUsableHours =
    rows !== null &&
    rows.length > 0 &&
    rows.some((row) => !row.isClosed && (row.windows?.length ?? 0) > 0);

  if (!hasUsableHours) {
    return {
      usesTypicalHours: true,
      days: MONDAY_FIRST_DAYS.map(({ index, name }) => ({
        dayIndex: index,
        dayName: name,
        isToday: false,
        isClosed: false,
        windows: [{ start: TYPICAL_OPEN_MINUTES, end: TYPICAL_CLOSE_MINUTES }],
      })),
    };
  }

  return {
    usesTypicalHours: false,
    days: MONDAY_FIRST_DAYS.map(({ index, name }) => {
      const row = rows.find((candidate) => candidate.dayIndex === index);
      return {
        dayIndex: index,
        dayName: name,
        isToday: row?.isToday ?? false,
        isClosed: row?.isClosed ?? true,
        windows: row?.windows ?? null,
      };
    }),
  };
}

export function buildPopularTimes(
  schedule: BusinessSchedule | null,
  seed: string,
  now: Date | null = new Date(),
): PopularTimes {
  const clock = getManilaClock(now ?? new Date());
  const currentDayIndex = clock.dayIndex;
  const currentHour = Math.floor(clock.minutes / 60);
  const { days, usesTypicalHours } = resolveDays(schedule);

  const resolved: PopularDay[] = days.map((day) => {
    const factor = WEEKDAY_FACTOR[day.dayIndex] ?? 1;
    const hours: PopularHour[] = BASE_CURVE.map((base, hour) => {
      if (!isOpenAt(hour * 60 + 30, day.windows)) {
        return { hour, level: 0 };
      }

      const jitter =
        (hashUnit(`${seed}:${day.dayIndex}:${hour}`) - 0.5) * 12;
      const earlyPenalty = hour < 7 ? -18 : 0;
      const level = Math.round(
        Math.max(6, Math.min(100, base * factor + jitter + earlyPenalty)),
      );
      return { hour, level };
    });

    const openHours = hours.filter((entry) => entry.level > 0);
    const peak = openHours.reduce<PopularHour | null>(
      (best, entry) => (!best || entry.level > best.level ? entry : best),
      null,
    );
    const isToday = day.dayIndex === currentDayIndex;
    const isClosed = day.isClosed || openHours.length === 0;

    let summary: string;
    if (isClosed) {
      summary = "Closed";
    } else if (!peak) {
      summary = "Usually quiet all day";
    } else if (peak.level >= 80) {
      summary = `Usually busiest around ${formatPopularHour(peak.hour)}`;
    } else if (peak.level >= 60) {
      summary = `A little busy around ${formatPopularHour(peak.hour)}`;
    } else {
      summary = "Usually quiet throughout the day";
    }

    return {
      dayIndex: day.dayIndex,
      dayName: day.dayName,
      shortName: SHORT_DAY_NAMES[day.dayIndex],
      isToday,
      isClosed,
      hours,
      peakHour: peak?.hour ?? null,
      peakLevel: peak?.level ?? 0,
      hoursLabel: describeWindows(day.windows),
      summary,
    };
  });

  return {
    days: resolved,
    usesTypicalHours,
    currentDayIndex,
    currentHour,
  };
}

/**
 * Picks the day a chart should open on: today when it has data, otherwise the
 * first open day, otherwise Monday.
 */
export function defaultPopularDayIndex(times: PopularTimes): number {
  const today = times.days.find((day) => day.isToday && !day.isClosed);
  if (today) return today.dayIndex;
  const firstOpen = times.days.find((day) => !day.isClosed);
  return firstOpen?.dayIndex ?? times.days[0]?.dayIndex ?? 1;
}
