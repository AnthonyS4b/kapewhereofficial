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

function tokenize(raw: string): Set<string> {
  const normalized = normalizeText(raw);
  if (!normalized) return new Set();
  const tokens = normalized
    .split(" ")
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
  return new Set(tokens.length > 0 ? tokens : normalized.split(" "));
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
 * Scores a submission against existing cafes and peer suggestions to surface
 * likely duplicate listings before an admin publishes them.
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
  const targetNameTokens = tokenize(target.name);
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

    if (
      target.spotKey &&
      cand.spotKey &&
      target.spotKey.toLowerCase() === cand.spotKey.toLowerCase()
    ) {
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

      if (distanceMeters <= 80) {
        score += 55;
        reasons.push(`${distanceMeters}m away`);
      } else if (distanceMeters <= 200) {
        score += 35;
        reasons.push(`${distanceMeters}m away`);
      } else if (distanceMeters <= 450) {
        score += 15;
        reasons.push(`${distanceMeters}m away`);
      }
    }

    const candName = normalizeText(cand.name);
    if (targetName && candName) {
      if (targetName === candName) {
        score += 55;
        reasons.push("Exact name match");
      } else if (
        targetName.length >= 4 &&
        candName.length >= 4 &&
        (targetName.includes(candName) || candName.includes(targetName))
      ) {
        score += 40;
        reasons.push("Similar name");
      } else {
        const nameOverlap = jaccard(targetNameTokens, tokenize(cand.name));
        if (nameOverlap >= 0.6) {
          score += 38;
          reasons.push("High name token overlap");
        } else if (nameOverlap >= 0.4) {
          score += 22;
          reasons.push("Partial name overlap");
        }
      }
    }

    const addrOverlap = jaccard(targetAddrTokens, tokenize(cand.address));
    const candCity = normalizeText(cand.city);
    const sameCity = Boolean(targetCity && candCity && targetCity === candCity);

    if (addrOverlap >= 0.5) {
      score += 30;
      reasons.push("Matching street address");
    } else if (addrOverlap >= 0.3 && sameCity) {
      score += 18;
      reasons.push("Same area & street keywords");
    } else if (sameCity && score >= 35) {
      score += 10;
      reasons.push("Same city");
    }

    // Require strong combined evidence so unrelated cafes in the same city aren't flagged.
    if (score >= 55) {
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
