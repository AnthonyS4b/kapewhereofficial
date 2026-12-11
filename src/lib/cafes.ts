import type {
  Cafe,
  LaptopPolicy,
  NoiseLevel,
  OutletCoverage,
  WorkScore,
} from "@/lib/types";

const OUTLET_POINTS: Record<OutletCoverage, number> = {
  none: 0,
  some: 14,
  most: 25,
};

const NOISE_POINTS: Record<NoiseLevel, number> = {
  quiet: 20,
  moderate: 14,
  lively: 5,
};

const POLICY_POINTS: Record<LaptopPolicy, number> = {
  welcome: 15,
  limited: 8,
  discouraged: 0,
};

function wifiPoints(mbps: number | null): number {
  if (mbps === null || mbps <= 0) return 0;
  if (mbps >= 100) return 25;
  if (mbps >= 50) return 22;
  if (mbps >= 25) return 18;
  if (mbps >= 10) return 12;
  return 6;
}

function timePoints(cafe: Cafe): number {
  if (cafe.timeLimitMins === null) return 10;
  if (cafe.timeLimitMins >= 240) return 8;
  if (cafe.timeLimitMins >= 180) return 5;
  if (cafe.timeLimitMins >= 120) return 3;
  return 1;
}

function valuePoints(cafe: Cafe): number {
  if (!cafe.minSpend) return 5;
  if (cafe.minSpend <= 100) return 4;
  if (cafe.minSpend <= 200) return 3;
  if (cafe.minSpend <= 300) return 2;
  return 1;
}

/**
 * A 0–5 work-friendliness score. Kept deliberately simple in the MVP:
 * the breakdown is shown on the cafe page so users can judge what matters.
 */
export function getWorkScore(cafe: Cafe): WorkScore {
  const breakdown = {
    wifi: wifiPoints(cafe.wifiMbps),
    outlets: OUTLET_POINTS[cafe.outletCoverage],
    noise: NOISE_POINTS[cafe.noiseLevel],
    policy: POLICY_POINTS[cafe.laptopPolicy],
    time: timePoints(cafe),
    value: valuePoints(cafe),
  };

  const total =
    breakdown.wifi +
    breakdown.outlets +
    breakdown.noise +
    breakdown.policy +
    breakdown.time +
    breakdown.value;

  return {
    score: Math.round((total / 20) * 10) / 10,
    breakdown,
  };
}

/** Rough cost of a 3-hour stay: max(one drink, min spend) plus a second drink. */
export function estimateStay(cafe: Cafe, hours = 3): number {
  const base = Math.max(cafe.avgDrink, cafe.minSpend ?? 0);
  const extraDrinks = hours >= 3 ? 0.5 : 0;
  return Math.round(base + cafe.avgDrink * extraDrinks);
}

export function toMinutes(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function formatTime(time: string): string {
  const total = toMinutes(time);
  const hour24 = Math.floor(total / 60) % 24;
  const minute = total % 60;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${minute.toString().padStart(2, "0")} ${suffix}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function getManilaClock(date = new Date()): {
  day: string;
  dayIndex: number;
  minutes: number;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "0";

  const day = get("weekday");
  const dayIndex = WEEKDAYS.indexOf(day as (typeof WEEKDAYS)[number]);

  return {
    day,
    dayIndex: dayIndex === -1 ? 0 : dayIndex,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function isOpenNow(cafe: Cafe, now = new Date()): boolean {
  if (cafe.is24h) return true;

  const { day, dayIndex, minutes } = getManilaClock(now);
  const opens = toMinutes(cafe.opensAt);
  const closes = toMinutes(cafe.closesAt);

  if (!Number.isFinite(opens) || !Number.isFinite(closes) || opens === closes) {
    return false;
  }

  const prevDay = WEEKDAYS[(dayIndex + 6) % 7];

  // Yesterday's overnight shift carrying past midnight into today.
  if (closes < opens && !cafe.closedDays.includes(prevDay) && minutes < closes) {
    return true;
  }

  if (cafe.closedDays.includes(day)) return false;

  if (closes > opens) return minutes >= opens && minutes < closes;
  return minutes >= opens;
}

export function hoursLabel(cafe: Cafe): string {
  if (cafe.is24h) return "Open 24 hours";
  return `${formatTime(cafe.opensAt)} – ${formatTime(cafe.closesAt)}`;
}

export function closedDaysLabel(cafe: Cafe): string | null {
  if (cafe.closedDays.length === 0) return null;
  const names = cafe.closedDays.map((day) => {
    const index = WEEKDAYS.indexOf(day as (typeof WEEKDAYS)[number]);
    return index === -1 ? day : WEEKDAYS[index];
  });
  return `Closed ${names.join(", ")}`;
}

export function verifiedLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "recently";

  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
  }).format(date);
}

export function verifiedDateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "recently";

  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(date);
}

export function priceBandLabel(band: Cafe["priceBand"]): string {
  return "₱".repeat(band);
}

export function outletLabel(value: OutletCoverage): string {
  if (value === "most") return "Most seats";
  if (value === "some") return "Some seats";
  return "None";
}

export function noiseLabel(value: NoiseLevel): string {
  if (value === "quiet") return "Quiet";
  if (value === "moderate") return "Buzzing";
  return "Lively";
}

export function laptopLabel(value: LaptopPolicy): string {
  if (value === "welcome") return "Welcome";
  if (value === "limited") return "Limited";
  return "Discouraged";
}

export function getScoreTone(score: number): {
  bg: string;
  text: string;
  ring: string;
  soft: string;
} {
  if (score >= 4.5) {
    return {
      bg: "bg-emerald-700",
      text: "text-white",
      ring: "ring-emerald-700/20",
      soft: "border-emerald-200 bg-emerald-50 text-emerald-900",
    };
  }
  if (score >= 4) {
    return {
      bg: "bg-amber-700",
      text: "text-white",
      ring: "ring-amber-700/20",
      soft: "border-amber-200 bg-amber-50 text-amber-900",
    };
  }
  if (score >= 3) {
    return {
      bg: "bg-orange-700",
      text: "text-white",
      ring: "ring-orange-700/20",
      soft: "border-orange-200 bg-orange-50 text-orange-900",
    };
  }
  return {
    bg: "bg-stone-600",
    text: "text-white",
    ring: "ring-stone-600/20",
    soft: "border-stone-200 bg-stone-50 text-stone-800",
  };
}

/**
 * Validates that a lat/lng pair is finite, in range, and not Null Island (0, 0).
 */
export function hasValidCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
): boolean {
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  return true;
}

export function distanceKm(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const radius = 6371;
  const dLat = ((to.lat - from.lat) * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((from.lat * Math.PI) / 180) *
      Math.cos((to.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}
