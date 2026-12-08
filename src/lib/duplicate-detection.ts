import { distanceKm } from "@/lib/cafes";

export interface DuplicateCandidate {
  id: string;
  kind: "cafe" | "suggestion";
  name: string;
  address: string;
  city: string;
  status: string;
  slug?: string | null;
  lat: number | null;
  lng: number | null;
  spotKey?: string | null;
}

export interface DuplicateMatch {
  id: string;
  kind: "cafe" | "suggestion";
  name: string;
  address: string;
  city: string;
  status: string;
  slug?: string | null;
  distanceMeters: number | null;
  score: number;
  confidence: "high" | "medium";
  reasons: string[];
}

const STOP_WORDS = new Set([
  "cafe",
  "coffee",
  "shop",
  "roasters",
  "roastery",
  "bar",
  "house",
  "co",
  "the",
  "and",
  "st",
  "street",
  "ave",
  "avenue",
  "rd",
  "road",
  "blvd",
  "ph",
  "philippines",
  "city",
]);

function normalizeText(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function meaningfulTokens(raw: string): string[] {
  const normalized = normalizeText(raw);
  if (!normalized) return [];
  return normalized
    .split(" ")
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function tokenize(raw: string): Set<string> {
  const tokens = meaningfulTokens(raw);
  return new Set(tokens);
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) {
    if (b.has(token)) shared += 1;
  }
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
}

/**
 * Scores a submission against existing cafes and open peer suggestions to
 * surface likely duplicate listings before an admin publishes them.
 */
export function findDuplicateMatches(
  target: {
    id?: string;
    name: string;
    address: string;
    city: string;
    lat: number | null;
    lng: number | null;
    spotKey?: string | null;
    cafeId?: string | null;
  },
  candidates: DuplicateCandidate[],
): DuplicateMatch[] {
  const targetName = normalizeText(target.name);
  const targetMeaningful = meaningfulTokens(target.name);
  const targetMeaningfulStr = targetMeaningful.join(" ");
  const targetNameTokens = new Set(targetMeaningful);
  const targetAddrTokens = tokenize(target.address);
  const targetCity = normalizeText(target.city);

  const matches: DuplicateMatch[] = [];

  for (const cand of candidates) {
    if (target.id && cand.id === target.id) continue;
    // Don't flag the exact cafe an edit suggestion intentionally targets.
    if (target.cafeId && cand.kind === "cafe" && cand.id === target.cafeId) {
      continue;
    }

    let score = 0;
    const reasons: string[] = [];

    const sameSpotKey = Boolean(
      target.spotKey &&
        cand.spotKey &&
        target.spotKey.toLowerCase() === cand.spotKey.toLowerCase(),
    );
    if (sameSpotKey) {
      score += 90;
      reasons.push("Same OSM spot key");
    }

    let distanceMeters: number | null = null;
    if (
      target.lat !== null &&
      target.lng !== null &&
      cand.lat !== null &&
      cand.lng !== null
    ) {
      const km = distanceKm(
        { lat: target.lat, lng: target.lng },
        { lat: cand.lat, lng: cand.lng },
      );
      distanceMeters = Math.round(km * 1000);
    }

    const candCity = normalizeText(cand.city);
    const sameCity = Boolean(targetCity && candCity && targetCity === candCity);
    const differentCity = Boolean(
      targetCity && candCity && targetCity !== candCity,
    );

    // If coordinates prove they are > 1.5 km apart (and not the same OSM spot key),
    // treat them as separate branches rather than duplicates (e.g. Starbucks branches).
    if (!sameSpotKey && distanceMeters !== null && distanceMeters > 1500) {
      continue;
    }

    // If no coordinates exist and the cities explicitly differ, skip chain false positives.
    if (!sameSpotKey && distanceMeters === null && differentCity) {
      continue;
    }

    // Name similarity (excluding stop words like "cafe"/"coffee").
    const candName = normalizeText(cand.name);
    const candMeaningful = meaningfulTokens(cand.name);
    const candMeaningfulStr = candMeaningful.join(" ");
    const candNameTokens = new Set(candMeaningful);
    let nameScore = 0;

    if (targetName && candName) {
      if (targetName === candName) {
        // Exact name alone is strong only when in the same area/city or without conflicting distance.
        nameScore = 50;
        reasons.push("Exact name match");
      } else if (
        targetMeaningfulStr.length >= 4 &&
        candMeaningfulStr.length >= 4 &&
        (targetMeaningfulStr.includes(candMeaningfulStr) ||
          candMeaningfulStr.includes(targetMeaningfulStr))
      ) {
        nameScore = 38;
        reasons.push("Similar name");
      } else {
        const nameOverlap = jaccard(targetNameTokens, candNameTokens);
        if (nameOverlap >= 0.6) {
          nameScore = 36;
          reasons.push("High name token overlap");
        } else if (nameOverlap >= 0.4) {
          nameScore = 22;
          reasons.push("Partial name overlap");
        }
      }
    }
    score += nameScore;

    // Proximity bonus: never flag unrelated cafes inside the same mall/building on distance alone.
    if (distanceMeters !== null) {
      if (distanceMeters <= 80) {
        score += 35;
        reasons.push(`${distanceMeters}m away`);
      } else if (distanceMeters <= 200) {
        score += 25;
        reasons.push(`${distanceMeters}m away`);
      } else if (distanceMeters <= 450) {
        score += 12;
        reasons.push(`${distanceMeters}m away`);
      }
    }

    const addrOverlap = jaccard(targetAddrTokens, tokenize(cand.address));
    if (addrOverlap >= 0.5) {
      score += 24;
      reasons.push("Matching street address");
    } else if (addrOverlap >= 0.3 && sameCity) {
      score += 14;
      reasons.push("Same area & street keywords");
    } else if (sameCity && nameScore >= 36) {
      score += 10;
      reasons.push("Same city");
    }

    // Require either the same OSM spot key OR meaningful name similarity combined with location evidence.
    const hasLocationSupport =
      (distanceMeters !== null && distanceMeters <= 450) ||
      addrOverlap >= 0.3 ||
      sameCity;

    if (sameSpotKey || (nameScore >= 22 && hasLocationSupport && score >= 58)) {
      matches.push({
        id: cand.id,
        kind: cand.kind,
        name: cand.name,
        address: cand.address,
        city: cand.city,
        status: cand.status,
        slug: cand.slug ?? null,
        distanceMeters,
        score: Math.min(100, score),
        confidence: score >= 75 ? "high" : "medium",
        reasons,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 5);
}
