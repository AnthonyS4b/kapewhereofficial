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
 * About copy for an OpenStreetMap café. Avoids repeating hero tags or raw
 * OpenStreetMap boilerplate; shows only genuine non-duplicate notes (such as
 * holiday schedule caveats) or leaves the card empty to invite an editorial note.
 */
export function buildNearbyAbout(
  _cafe: NearbyCafe,
  schedule: BusinessSchedule | null,
): CafeAbout {
  const sentences: string[] = [];

  if (schedule?.days && schedule.holidayNote) {
    sentences.push(schedule.holidayNote);
  }

  return {
    intro: null,
    sentences,
    highlights: [],
    source: "osm",
    hasContent: sentences.length > 0,
  };
}
