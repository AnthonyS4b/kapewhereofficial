export interface SimilarCafeItem {
  id: string;
  kind: "curated" | "osm";
  slug?: string;
  name: string;
  /** Human-readable neighbourhood or city for the card subtitle. */
  area?: string | null;
  city?: string | null;
  distanceKm: number | null;
  hoursSummary?: string | null;
  openNow?: boolean | null;
  cuisine?: string[];
  tags?: string[];
  priceBand?: number | null;
  aircon?: boolean | null;
  outdoorSeating?: boolean | null;
  wifi?: boolean | null;
  /** Filled in by the ranker: a short reason this spot was suggested. */
  matchLabel?: string | null;
}

export interface SimilarAnchor {
  city?: string | null;
  cuisine?: string[];
  tags?: string[];
  priceBand?: number | null;
  aircon?: boolean | null;
  outdoorSeating?: boolean | null;
  wifi?: boolean | null;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function overlapCount(a: string[] | undefined, b: string[] | undefined): number {
  if (!a || !b || a.length === 0 || b.length === 0) return 0;
  const left = new Set(a.map(normalize).filter(Boolean));
  return b.reduce(
    (count, value) => (left.has(normalize(value)) ? count + 1 : count),
    0,
  );
}

function firstOverlap(
  a: string[] | undefined,
  b: string[] | undefined,
): string | null {
  if (!a || !b) return null;
  const left = new Set(a.map(normalize).filter(Boolean));
  for (const value of b) {
    if (left.has(normalize(value)) && value.trim()) return value.trim();
  }
  return null;
}

function humanize(value: string): string {
  const cleaned = value.replace(/[_-]+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

/**
 * Ranks nearby/related cafés by a blend of proximity and similarity. Distance is
 * the baseline (people expect close options), then shared cuisine/tags, price
 * band, seating/aircon, and open-now status nudge the order.
 */
export function rankSimilarCafes(
  anchor: SimilarAnchor,
  candidates: SimilarCafeItem[],
  limit = 3,
): SimilarCafeItem[] {
  const scored = candidates
    .filter((candidate) => candidate.name.trim().length > 0)
    .map((candidate) => {
      const cuisineOverlap = overlapCount(anchor.cuisine, candidate.cuisine);
      const tagOverlap = overlapCount(anchor.tags, candidate.tags);
      const sameCity =
        Boolean(anchor.city) &&
        Boolean(candidate.city) &&
        normalize(anchor.city ?? "") === normalize(candidate.city ?? "");

      let score = 0;
      if (candidate.distanceKm !== null) {
        score -= Math.min(candidate.distanceKm, 30) * 0.65;
      }
      if (sameCity) score += 3.5;
      score += Math.min(cuisineOverlap, 2) * 5;
      score += Math.min(tagOverlap, 3) * 2.5;

      if (
        anchor.priceBand !== null &&
        anchor.priceBand !== undefined &&
        candidate.priceBand !== null &&
        candidate.priceBand !== undefined
      ) {
        const gap = Math.abs(anchor.priceBand - candidate.priceBand);
        if (gap === 0) score += 2.5;
        else if (gap === 1) score += 1;
      }

      if (
        anchor.aircon !== null &&
        anchor.aircon !== undefined &&
        candidate.aircon === anchor.aircon
      ) {
        score += 1.5;
      }
      if (
        anchor.outdoorSeating !== null &&
        anchor.outdoorSeating !== undefined &&
        candidate.outdoorSeating === anchor.outdoorSeating
      ) {
        score += 1.5;
      }
      if (
        anchor.wifi !== null &&
        anchor.wifi !== undefined &&
        candidate.wifi === anchor.wifi
      ) {
        score += 1;
      }
      if (candidate.openNow) score += 1.5;

      const sharedCuisine = firstOverlap(anchor.cuisine, candidate.cuisine);
      const sharedTag = firstOverlap(anchor.tags, candidate.tags);
      const matchLabel = candidate.openNow
        ? "Open now"
        : sharedCuisine
          ? humanize(sharedCuisine)
          : sharedTag
            ? humanize(sharedTag)
            : sameCity
              ? "Same area"
              : null;

      return { candidate, score, matchLabel };
    });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const distanceA = a.candidate.distanceKm ?? Number.POSITIVE_INFINITY;
    const distanceB = b.candidate.distanceKm ?? Number.POSITIVE_INFINITY;
    if (distanceA !== distanceB) return distanceA - distanceB;
    return a.candidate.name.localeCompare(b.candidate.name);
  });

  return scored.slice(0, limit).map(({ candidate, matchLabel }) => ({
    ...candidate,
    matchLabel,
  }));
}
