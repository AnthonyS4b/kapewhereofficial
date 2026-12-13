import { laptopLabel, priceBandLabel } from "@/lib/cafes";
import type { BusinessSchedule, NearbyCafe } from "@/lib/nearby";
import type { Cafe } from "@/lib/types";

export interface CafeAbout {
  intro: string | null;
  sentences: string[];
  highlights: string[];
  source: "verified" | "osm";
  hasContent: boolean;
}

const PRICE_BAND_WORDS = ["Budget", "Mid-range", "Premium", "Splurge"] as const;

function humanizeToken(value: string): string {
  const cleaned = value.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

function joinList(values: string[]): string {
  if (values.length <= 1) return values[0] ?? "";
  if (values.length === 2) return `${values[0]} and ${values[1]}`;
  return `${values.slice(0, -1).join(", ")}, and ${values[values.length - 1]}`;
}

/**
 * About copy for a curated, field-verified listing. The description lives here
 * instead of the hero so the page reads like a Google Maps place sheet.
 */
export function buildCuratedAbout(cafe: Cafe): CafeAbout {
  const intro = cafe.description.trim() ? cafe.description.trim() : null;
  const bandWord = PRICE_BAND_WORDS[cafe.priceBand - 1] ?? "Mid-range";

  const highlights = unique([
    `${priceBandLabel(cafe.priceBand)} · ${bandWord}`,
    `${cafe.seats} seats`,
    `Laptop ${laptopLabel(cafe.laptopPolicy).toLowerCase()}`,
    cafe.gcash ? "GCash accepted" : "Cash only",
    ...(cafe.studentDiscount ? ["Student discount"] : []),
    ...cafe.tags.slice(0, 3).map(humanizeToken),
  ]);

  return {
    intro,
    sentences: [],
    highlights,
    source: "verified",
    hasContent: Boolean(intro) || highlights.length > 0,
  };
}

/**
 * About copy for an OpenStreetMap café. Only statements backed by an OSM tag are
 * written; missing data becomes an invitation to contribute, never invented prose.
 */
export function buildNearbyAbout(
  cafe: NearbyCafe,
  schedule: BusinessSchedule | null,
): CafeAbout {
  const cuisines = unique(
    cafe.cuisine
      .map(humanizeToken)
      .filter((label) => label && label.toLowerCase() !== "cafe"),
  ).slice(0, 3);

  const area = cafe.city.trim() || cafe.address.trim();
  const sentences: string[] = [];

  if (cuisines.length > 0) {
    sentences.push(
      `Listed on OpenStreetMap as ${joinList(
        cuisines.map((label) => label.toLowerCase()),
      )}${area ? ` in ${area}` : ""}.`,
    );
  }

  if (cafe.aircon === true) {
    sentences.push("Air-conditioned seating is listed.");
  } else if (cafe.aircon === false) {
    sentences.push("No aircon is listed.");
  }

  if (cafe.outdoorSeating === true) {
    sentences.push("Outdoor seating is available.");
  } else if (cafe.outdoorSeating === false) {
    sentences.push("Indoor seating only.");
  }

  if (schedule?.days && schedule.holidayNote) {
    sentences.push(schedule.holidayNote);
  }

  const highlights = unique([
    ...cuisines,
    ...(cafe.aircon === true
      ? ["Air-conditioned"]
      : cafe.aircon === false
        ? ["Open-air"]
        : []),
    ...(cafe.outdoorSeating === true
      ? ["Outdoor seating"]
      : cafe.outdoorSeating === false
        ? ["Indoor only"]
        : []),
    ...(cafe.wifiTag ? [cafe.wifiTag.toLowerCase() === "yes" ? "Wi-Fi" : "No Wi-Fi"] : []),
  ]);

  return {
    intro: null,
    sentences,
    highlights,
    source: "osm",
    hasContent: sentences.length > 0 || highlights.length > 0,
  };
}
