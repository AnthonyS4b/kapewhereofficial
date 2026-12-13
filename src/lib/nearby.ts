import { distanceKm, getManilaClock, hasValidCoordinates } from "@/lib/cafes";
import type { Cafe } from "@/lib/types";

export interface NearbyCafe {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address: string;
  city: string;
  openingHours: string | null;
  wifiTag: string | null;
  wifiFee: string | null;
  aircon: boolean | null;
  outdoorSeating: boolean | null;
  phone: string | null;
  cuisine: string[];
  website: string | null;
  osmImage?: string | null;
  wikimediaCommons?: string | null;
  wikidataId?: string | null;
}

const FOCUSED_NEARBY_KEY = "kapewhere:focused-nearby";

const CAFE_MATCH_STOP_WORDS = new Set([
  "cafe",
  "coffee",
  "kape",
  "kapehan",
  "shop",
  "roasters",
  "roastery",
  "bar",
  "house",
  "co",
  "the",
  "and",
  "ph",
  "philippines",
  "branch",
]);

/**
 * Normalizes a cafe name for cross-source deduplication (strips diacritics,
 * punctuation, and repeated whitespace).
 */
export function normalizeCafeNameForMatch(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function meaningfulCafeTokens(raw: string): string[] {
  const normalized = normalizeCafeNameForMatch(raw);
  if (!normalized) return [];
  return normalized
    .split(" ")
    .filter((token) => token.length >= 2 && !CAFE_MATCH_STOP_WORDS.has(token));
}

/**
 * Checks whether two cafe names refer to the same brand/shop without merging
 * unrelated neighboring independent cafes in the same street or mall.
 */
export function areLikelySameCafeName(nameA: string, nameB: string): boolean {
  const normA = normalizeCafeNameForMatch(nameA);
  const normB = normalizeCafeNameForMatch(nameB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const tokensA = meaningfulCafeTokens(nameA);
  const tokensB = meaningfulCafeTokens(nameB);

  // If one side consists solely of generic cafe words (e.g. "Kape" or "The Coffee Shop"),
  // require exact normalized equality rather than collapsing everything.
  if (tokensA.length === 0 || tokensB.length === 0) {
    return false;
  }

  const joinedA = tokensA.join(" ");
  const joinedB = tokensB.join(" ");
  if (joinedA === joinedB) return true;

  if (
    joinedA.length >= 4 &&
    joinedB.length >= 4 &&
    (joinedA.includes(joinedB) || joinedB.includes(joinedA))
  ) {
    return true;
  }

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared += 1;
  }
  const union = setA.size + setB.size - shared;
  return union > 0 && shared / union >= 0.6;
}

/**
 * Determines whether a curated cafe and a live OpenStreetMap cafe represent
 * the same physical establishment. Requires name correspondence so adjacent
 * independent coffee shops in the same building or street block are never hidden.
 */
export function isSameCafeSpot(
  verified: { name: string; lat: number; lng: number },
  nearby: { name: string; lat: number; lng: number },
): boolean {
  if (
    !hasValidCoordinates(verified.lat, verified.lng) ||
    !hasValidCoordinates(nearby.lat, nearby.lng)
  ) {
    return false;
  }

  const km = distanceKm(verified, nearby);
  if (km > 0.14) return false;
  return areLikelySameCafeName(verified.name, nearby.name);
}

/**
 * Returns true when a nearby cafe explicitly lists Wi-Fi availability
 * (excluding entries that say no Wi-Fi is listed).
 */
export function hasOsmWifi(wifiTag: string | null | undefined): boolean {
  if (!wifiTag) return false;
  const lower = wifiTag.trim().toLowerCase();
  if (
    !lower ||
    lower === "no" ||
    lower.includes("no wifi") ||
    lower.includes("no wi-fi")
  ) {
    return false;
  }
  return true;
}

export function buildSuggestUrlFromNearby(cafe: NearbyCafe): string {
  const params = new URLSearchParams();
  params.set("spot", cafe.id);
  params.set("cafe", cafe.name);
  if (cafe.address) params.set("address", cafe.address);
  if (cafe.city) params.set("city", cafe.city);
  if (cafe.website) params.set("facebookUrl", cafe.website);
  params.set("lat", cafe.lat.toFixed(6));
  params.set("lng", cafe.lng.toFixed(6));
  return `/suggest?${params.toString()}`;
}

/**
 * Builds a deep link to `/explore` focused on an OSM cafe, carrying lightweight
 * fallback fields so the detail view opens immediately even if live Overpass/Nominatim
 * omits the pin from its paginated results.
 */
export function buildExploreFocusUrl(
  cafe: NearbyCafe,
  fallbackLabel?: string,
): string {
  const params = new URLSearchParams({
    focus: cafe.id,
    lat: String(cafe.lat),
    lng: String(cafe.lng),
    label: fallbackLabel || cafe.city || cafe.name,
    name: cafe.name,
  });
  if (cafe.address) params.set("address", cafe.address);
  if (cafe.city) params.set("city", cafe.city);
  if (cafe.openingHours) params.set("hours", cafe.openingHours);
  return `/explore?${params.toString()}`;
}

export function rememberFocusedNearbyCafe(cafe: NearbyCafe): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(FOCUSED_NEARBY_KEY, JSON.stringify(cafe));
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

export function readFocusedNearbyCafe(id: string): NearbyCafe | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(FOCUSED_NEARBY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<NearbyCafe>;
    if (
      parsed &&
      parsed.id === id &&
      typeof parsed.name === "string" &&
      typeof parsed.lat === "number" &&
      typeof parsed.lng === "number"
    ) {
      return {
        id: parsed.id,
        name: parsed.name,
        lat: parsed.lat,
        lng: parsed.lng,
        address: typeof parsed.address === "string" ? parsed.address : "",
        city: typeof parsed.city === "string" ? parsed.city : "",
        openingHours:
          typeof parsed.openingHours === "string" ? parsed.openingHours : null,
        wifiTag: typeof parsed.wifiTag === "string" ? parsed.wifiTag : null,
        wifiFee: typeof parsed.wifiFee === "string" ? parsed.wifiFee : null,
        aircon: typeof parsed.aircon === "boolean" ? parsed.aircon : null,
        outdoorSeating:
          typeof parsed.outdoorSeating === "boolean"
            ? parsed.outdoorSeating
            : null,
        phone: typeof parsed.phone === "string" ? parsed.phone : null,
        cuisine: Array.isArray(parsed.cuisine)
          ? parsed.cuisine.filter((c): c is string => typeof c === "string")
          : [],
        website: typeof parsed.website === "string" ? parsed.website : null,
        osmImage: typeof parsed.osmImage === "string" ? parsed.osmImage : null,
        wikimediaCommons:
          typeof parsed.wikimediaCommons === "string"
            ? parsed.wikimediaCommons
            : null,
        wikidataId:
          typeof parsed.wikidataId === "string" ? parsed.wikidataId : null,
      };
    }
  } catch {
    // Ignore malformed storage entries.
  }
  return null;
}

export type OsmOpenState = "open" | "closed" | "unknown" | "unavailable";

export interface OsmOpenStatus {
  state: OsmOpenState;
  label: string;
}

export interface DayScheduleRow {
  dayIndex: number;
  dayName: string;
  hoursText: string;
  isClosed: boolean;
  isToday: boolean;
  /**
   * Opening windows in minutes from midnight, when known. `null` means closed
   * or unparseable. Used by the popular-times estimate so the curve follows
   * real hours (including split shifts and overnight windows).
   */
  windows?: TimeWindow[] | null;
}

export interface BusinessSchedule {
  status: OsmOpenStatus;
  todaySummary: string;
  transitionNote?: string | null;
  isClosingSoon?: boolean;
  days: DayScheduleRow[] | null;
  holidayNote: string | null;
}

const DAY_INDEX: Record<string, number> = {
  su: 0,
  sun: 0,
  sunday: 0,
  mo: 1,
  mon: 1,
  monday: 1,
  tu: 2,
  tue: 2,
  tuesday: 2,
  we: 3,
  wed: 3,
  wednesday: 3,
  th: 4,
  thu: 4,
  thursday: 4,
  fr: 5,
  fri: 5,
  friday: 5,
  sa: 6,
  sat: 6,
  saturday: 6,
};

const MONDAY_FIRST_DAYS: ReadonlyArray<{ index: number; name: string }> = [
  { index: 1, name: "Monday" },
  { index: 2, name: "Tuesday" },
  { index: 3, name: "Wednesday" },
  { index: 4, name: "Thursday" },
  { index: 5, name: "Friday" },
  { index: 6, name: "Saturday" },
  { index: 0, name: "Sunday" },
];

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export interface TimeWindow {
  start: number;
  end: number;
}

interface ParsedRule {
  days: Set<number>;
  windows: TimeWindow[] | "closed";
}

function parseDayToken(raw: string): number[] | null {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;

  if (cleaned.includes("-")) {
    const [startRaw, endRaw] = cleaned.split("-").map((s) => s.trim());
    const start = DAY_INDEX[startRaw];
    const end = DAY_INDEX[endRaw];
    if (start === undefined || end === undefined) return null;

    const days: number[] = [];
    let current = start;
    for (let guard = 0; guard < 7; guard++) {
      days.push(current);
      if (current === end) break;
      current = (current + 1) % 7;
    }
    return days;
  }

  const index = DAY_INDEX[cleaned];
  return index === undefined ? null : [index];
}

function parseDaysList(raw: string): Set<number> | null {
  const days = new Set<number>();
  for (const part of raw.split(",")) {
    const parsed = parseDayToken(part);
    if (!parsed) return null;
    for (const d of parsed) days.add(d);
  }
  return days.size > 0 ? days : null;
}

function parseTimePoint(raw: string): number | null {
  const match = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3]?.toLowerCase();

  if (!Number.isInteger(hour) || !Number.isInteger(minute) || minute > 59) {
    return null;
  }

  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem === "am") {
      if (hour === 12) hour = 0;
    } else if (hour !== 12) {
      hour += 12;
    }
  } else if (hour > 24 || (hour === 24 && minute > 0)) {
    return null;
  }

  return hour * 60 + minute;
}

function parseTimeWindows(raw: string): TimeWindow[] | "closed" | null {
  const lower = raw.trim().toLowerCase();
  if (lower === "off" || lower === "closed") return "closed";
  if (lower === "24/7" || lower === "00:00-24:00") {
    return [{ start: 0, end: 24 * 60 }];
  }

  const windows: TimeWindow[] = [];
  for (const segment of raw.split(",")) {
    const normalized = segment.trim().replace(/\s+to\s+/i, "-");
    const dashIndex = normalized.indexOf("-");
    if (dashIndex === -1) return null;

    const start = parseTimePoint(normalized.slice(0, dashIndex));
    const end = parseTimePoint(normalized.slice(dashIndex + 1));
    if (start === null || end === null || start === end) return null;
    windows.push({ start, end });
  }

  return windows.length > 0 ? windows : null;
}

function parseClause(
  clause: string,
): ParsedRule | { holidayNote: string } | "skip" | null {
  const trimmed = clause.trim();
  if (!trimmed) return "skip";

  if (/^ph\s+(off|closed)$/i.test(trimmed)) {
    return { holidayNote: "Closed on public holidays" };
  }
  if (/^(ph|sh)\b/i.test(trimmed)) return "skip";

  const match = trimmed.match(
    /^([A-Za-z]{2,9}(?:\s*[-,]\s*[A-Za-z]{2,9})*)\s+(.+)$/,
  );

  if (match && parseDaysList(match[1])) {
    const days = parseDaysList(match[1]);
    const windows = parseTimeWindows(match[2]);
    if (!days || !windows) return null;
    return { days, windows };
  }

  const windows = parseTimeWindows(trimmed);
  if (!windows) return null;
  return { days: new Set(ALL_DAYS), windows };
}

export function formatMinutes12h(minutes: number): string {
  const normalized = ((minutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const suffix = hour24 >= 12 ? "pm" : "am";
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${minute.toString().padStart(2, "0")} ${suffix}`;
}

function formatWindowsLabel(windows: TimeWindow[] | "closed" | null): string {
  if (!windows || windows === "closed") return "Closed";
  if (
    windows.length === 1 &&
    windows[0].start === 0 &&
    windows[0].end === 24 * 60
  ) {
    return "Open 24 hours";
  }
  return windows
    .map((w) => `${formatMinutes12h(w.start)} to ${formatMinutes12h(w.end)}`)
    .join(", ");
}

interface RuleEvaluation {
  open: boolean;
  viaCarryover: boolean;
  carryoverEnd: number | null;
}

function evaluateRulesAtTime(
  rules: ParsedRule[],
  dayIndex: number,
  minutes: number,
): RuleEvaluation {
  const prevDayIndex = (dayIndex + 6) % 7;

  let todayRule: ParsedRule | null = null;
  let prevRule: ParsedRule | null = null;

  for (const rule of rules) {
    if (rule.days.has(dayIndex)) todayRule = rule;
    if (rule.days.has(prevDayIndex)) prevRule = rule;
  }

  // Yesterday's overnight shift carrying past midnight into today [00:00, w.end).
  if (prevRule && prevRule.windows !== "closed") {
    for (const w of prevRule.windows) {
      if (w.end < w.start && minutes < w.end) {
        return { open: true, viaCarryover: true, carryoverEnd: w.end };
      }
    }
  }

  if (!todayRule || todayRule.windows === "closed") {
    return { open: false, viaCarryover: false, carryoverEnd: null };
  }

  for (const w of todayRule.windows) {
    if (w.end > w.start) {
      if (minutes >= w.start && minutes < w.end) {
        return { open: true, viaCarryover: false, carryoverEnd: null };
      }
    } else if (w.end < w.start) {
      // An overnight shift starting today only covers [w.start, 24:00) today;
      // [00:00, w.end) belongs to yesterday's prevRule checked above.
      if (minutes >= w.start) {
        return { open: true, viaCarryover: false, carryoverEnd: null };
      }
    }
  }

  return { open: false, viaCarryover: false, carryoverEnd: null };
}

function formatDurationHm(totalMinutes: number): string {
  const safe = Math.max(1, Math.round(totalMinutes));
  if (safe < 60) return `${safe} min`;
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

function getClosingCountdown(
  rules: ParsedRule[],
  dayIndex: number,
  minutes: number,
  evaluation: RuleEvaluation,
): { note: string | null; closingSoon: boolean } {
  let diff: number | null = null;
  let closeMinute = 0;

  if (evaluation.viaCarryover && evaluation.carryoverEnd !== null) {
    diff = evaluation.carryoverEnd - minutes;
    closeMinute = evaluation.carryoverEnd;
  } else {
    let todayRule: ParsedRule | null = null;
    for (const rule of rules) {
      if (rule.days.has(dayIndex)) todayRule = rule;
    }
    if (todayRule && todayRule.windows !== "closed") {
      for (const w of todayRule.windows) {
        if (w.end > w.start && minutes >= w.start && minutes < w.end) {
          diff = w.end - minutes;
          closeMinute = w.end;
          break;
        }
        if (w.end < w.start && minutes >= w.start) {
          diff = 24 * 60 - minutes + w.end;
          closeMinute = w.end;
          break;
        }
      }
    }
  }

  if (diff === null || diff <= 0) {
    return { note: null, closingSoon: false };
  }

  const closingSoon = diff <= 60;
  const closeStr = formatMinutes12h(closeMinute);
  return {
    note: closingSoon
      ? `Closes soon at ${closeStr} (in ${formatDurationHm(diff)})`
      : `Closes in ${formatDurationHm(diff)} (at ${closeStr})`,
    closingSoon,
  };
}

function getNextOpeningNote(
  rules: ParsedRule[],
  dayIndex: number,
  minutes: number,
): string | null {
  for (let offset = 0; offset <= 6; offset++) {
    const checkDay = (dayIndex + offset) % 7;
    let dayRule: ParsedRule | null = null;
    for (const rule of rules) {
      if (rule.days.has(checkDay)) dayRule = rule;
    }
    if (!dayRule || dayRule.windows === "closed" || dayRule.windows.length === 0) {
      continue;
    }

    const sortedStarts = [...dayRule.windows]
      .map((w) => w.start)
      .sort((a, b) => a - b);

    for (const start of sortedStarts) {
      if (offset === 0 && start <= minutes) continue;
      const diff = offset * 24 * 60 + start - minutes;
      const openTime = formatMinutes12h(start);

      if (offset === 0) {
        return `Opens today at ${openTime} (in ${formatDurationHm(diff)})`;
      }
      if (offset === 1) {
        return `Opens tomorrow at ${openTime}`;
      }
      const dayLabel =
        MONDAY_FIRST_DAYS.find((d) => d.index === checkDay)?.name ?? "";
      return dayLabel ? `Opens ${dayLabel} at ${openTime}` : `Opens at ${openTime}`;
    }
  }
  return null;
}

function buildTodaySummary(
  evaluation: RuleEvaluation,
  todayRow: DayScheduleRow | undefined,
  fallback: string,
): string {
  if (evaluation.viaCarryover && evaluation.carryoverEnd !== null) {
    const until = formatMinutes12h(evaluation.carryoverEnd);
    if (todayRow?.isClosed) {
      return `Open until ${until} (closed later today)`;
    }
    if (todayRow) {
      return `Open until ${until} · ${todayRow.hoursText} today`;
    }
    return `Open until ${until}`;
  }

  if (!todayRow) return fallback;
  return todayRow.isClosed ? "Closed today" : `${todayRow.hoursText} today`;
}

/**
 * Parses OpenStreetMap `opening_hours` into both live open status and a full
 * Monday-to-Sunday schedule for display in the Business Hours card.
 */
export function getOsmSchedule(
  openingHours: string | null,
  now: Date | null,
): BusinessSchedule {
  const raw = openingHours?.trim();
  if (!raw) {
    return {
      status: { state: "unavailable", label: "Hours unavailable" },
      todaySummary: "Hours aren't listed yet.",
      days: null,
      holidayNote: null,
    };
  }

  const normalized = raw.replace(/[–—]/g, "-").trim();
  const todayDayIndex = now ? getManilaClock(now).dayIndex : -1;

  if (normalized === "24/7") {
    return {
      status: { state: "open", label: "Open 24 hours" },
      todaySummary: "Open 24 hours today",
      transitionNote: "Open continuously",
      isClosingSoon: false,
      days: MONDAY_FIRST_DAYS.map(({ index, name }) => ({
        dayIndex: index,
        dayName: name,
        hoursText: "Open 24 hours",
        isClosed: false,
        isToday: index === todayDayIndex,
        windows: [{ start: 0, end: 24 * 60 }],
      })),
      holidayNote: null,
    };
  }

  const rules: ParsedRule[] = [];
  let holidayNote: string | null = null;

  for (const clause of normalized.split(";")) {
    const parsed = parseClause(clause);
    if (parsed === null) {
      return {
        status: { state: "unknown", label: "Check hours" },
        todaySummary: raw,
        days: null,
        holidayNote: null,
      };
    }
    if (parsed === "skip") continue;
    if ("holidayNote" in parsed) {
      holidayNote = parsed.holidayNote;
      continue;
    }
    rules.push(parsed);
  }

  if (rules.length === 0) {
    return {
      status: { state: "unknown", label: "Check hours" },
      todaySummary: raw,
      days: null,
      holidayNote,
    };
  }

  const days: DayScheduleRow[] = MONDAY_FIRST_DAYS.map(({ index, name }) => {
    let dayRule: ParsedRule | null = null;
    for (const rule of rules) {
      if (rule.days.has(index)) dayRule = rule;
    }
    const isClosed = !dayRule || dayRule.windows === "closed";

    // Include the tail of yesterday's overnight window in today's early hours.
    const windows: TimeWindow[] = [];
    if (dayRule && dayRule.windows !== "closed") {
      windows.push(...dayRule.windows);
    }
    const previousDayIndex = (index + 6) % 7;
    for (const rule of rules) {
      if (!rule.days.has(previousDayIndex) || rule.windows === "closed") {
        continue;
      }
      for (const window of rule.windows) {
        if (window.end < window.start) {
          windows.push({ start: 0, end: window.end });
        }
      }
    }

    return {
      dayIndex: index,
      dayName: name,
      hoursText: formatWindowsLabel(dayRule?.windows ?? null),
      isClosed,
      isToday: index === todayDayIndex,
      windows: windows.length > 0 ? windows : null,
    };
  });

  if (!now) {
    return {
      status: { state: "unknown", label: "Hours listed" },
      todaySummary: raw,
      days,
      holidayNote,
    };
  }

  const { dayIndex, minutes } = getManilaClock(now);
  const evaluation = evaluateRulesAtTime(rules, dayIndex, minutes);
  const todayRow = days.find((d) => d.dayIndex === dayIndex);
  const transition = evaluation.open
    ? getClosingCountdown(rules, dayIndex, minutes, evaluation)
    : {
        note: getNextOpeningNote(rules, dayIndex, minutes),
        closingSoon: false,
      };

  return {
    status: evaluation.open
      ? { state: "open", label: "Open now" }
      : { state: "closed", label: "Closed now" },
    todaySummary: buildTodaySummary(evaluation, todayRow, raw),
    transitionNote: transition.note,
    isClosingSoon: transition.closingSoon,
    days,
    holidayNote,
  };
}

export function getOsmOpenStatus(
  openingHours: string | null,
  now: Date | null,
): OsmOpenStatus {
  const schedule = getOsmSchedule(openingHours, now);
  if (schedule.status.label === "Open 24 hours") {
    return { state: "open", label: "Open 24h" };
  }
  return schedule.status;
}

const SHORT_DAY_TO_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getCafeSchedule(cafe: Cafe, now: Date | null): BusinessSchedule {
  if (cafe.is24h) {
    return getOsmSchedule("24/7", now);
  }

  const closedSet = new Set(
    cafe.closedDays
      .map((d) => SHORT_DAY_TO_INDEX[d])
      .filter((idx): idx is number => idx !== undefined),
  );

  const [oh, om] = cafe.opensAt.split(":").map(Number);
  const [ch, cm] = cafe.closesAt.split(":").map(Number);
  const start = (oh || 0) * 60 + (om || 0);
  const end = (ch || 0) * 60 + (cm || 0);
  const formattedHours = `${formatMinutes12h(start)} to ${formatMinutes12h(end)}`;

  const clock = now ? getManilaClock(now) : null;
  const todayIndex = clock?.dayIndex ?? -1;

  const days: DayScheduleRow[] = MONDAY_FIRST_DAYS.map(({ index, name }) => {
    const isClosed = closedSet.has(index);
    const previousDayIndex = (index + 6) % 7;
    const previousDayClosed = closedSet.has(previousDayIndex);
    const windows: TimeWindow[] = [];

    if (!isClosed && start !== end) {
      windows.push({ start, end });
      // An overnight shift carries into the next calendar day.
      if (end < start && !previousDayClosed) {
        windows.push({ start: 0, end });
      }
    }

    return {
      dayIndex: index,
      dayName: name,
      hoursText: isClosed ? "Closed" : formattedHours,
      isClosed,
      isToday: index === todayIndex,
      windows: windows.length > 0 ? windows : null,
    };
  });

  if (!clock) {
    return {
      status: { state: "unknown", label: "Hours listed" },
      todaySummary: formattedHours,
      days,
      holidayNote: null,
    };
  }

  const openDays = new Set(ALL_DAYS.filter((d) => !closedSet.has(d)));
  const cafeRules: ParsedRule[] = [
    { days: openDays, windows: start === end ? [] : [{ start, end }] },
  ];
  const evaluation = evaluateRulesAtTime(
    cafeRules,
    clock.dayIndex,
    clock.minutes,
  );
  const todayRow = days.find((d) => d.dayIndex === clock.dayIndex);
  const transition = evaluation.open
    ? getClosingCountdown(cafeRules, clock.dayIndex, clock.minutes, evaluation)
    : {
        note: getNextOpeningNote(cafeRules, clock.dayIndex, clock.minutes),
        closingSoon: false,
      };

  return {
    status: evaluation.open
      ? { state: "open", label: "Open now" }
      : { state: "closed", label: "Closed now" },
    todaySummary: buildTodaySummary(evaluation, todayRow, formattedHours),
    transitionNote: transition.note,
    isClosingSoon: transition.closingSoon,
    days,
    holidayNote: null,
  };
}
