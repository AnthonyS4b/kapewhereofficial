export interface AreaPreset {
  name: string;
  tagline: string;
  aliases?: readonly string[];
  lat: number;
  lng: number;
}

export const STARTER_AREAS: readonly AreaPreset[] = [
  {
    name: "Makati CBD",
    tagline: "Salcedo, Legaspi, Ayala & Poblacion",
    aliases: [
      "makati",
      "makati city",
      "ayala",
      "ayala makati",
      "poblacion",
      "salcedo",
      "salcedo village",
      "legaspi",
      "legaspi village",
    ],
    lat: 14.5547,
    lng: 121.0244,
  },
  {
    name: "BGC, Taguig",
    tagline: "High Street, Burgos Circle & Uptown",
    aliases: [
      "bgc",
      "bonifacio",
      "bonifacio global city",
      "taguig",
      "taguig city",
      "high street",
      "bgc high street",
      "burgos circle",
    ],
    lat: 14.5515,
    lng: 121.0498,
  },
  {
    name: "Katipunan / QC",
    tagline: "Katipunan, UP Diliman, Maginhawa & Morato",
    aliases: [
      "qc",
      "quezon city",
      "katipunan",
      "katipunan ave",
      "maginhawa",
      "tomas morato",
      "diliman",
      "up diliman",
    ],
    lat: 14.6396,
    lng: 121.0746,
  },
  {
    name: "Taft / Manila",
    tagline: "Taft Ave, Malate, Ermita & España",
    aliases: [
      "manila",
      "manila city",
      "taft",
      "taft ave",
      "taft avenue",
      "malate",
      "ermita",
      "espana",
      "ust",
    ],
    lat: 14.5648,
    lng: 120.9932,
  },
  {
    name: "Dasmariñas",
    tagline: "Dasmariñas, Aguinaldo Hwy & Cavite",
    aliases: [
      "dasmarinas",
      "dasmarinas city",
      "dasma",
      "cavite",
    ],
    lat: 14.326,
    lng: 120.941,
  },
  {
    name: "Cebu IT Park",
    tagline: "Lahug, IT Park & Cebu City",
    aliases: [
      "cebu",
      "cebu city",
      "it park",
      "it park cebu",
      "lahug",
    ],
    lat: 10.3304,
    lng: 123.9056,
  },
];

function normalizeAreaText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[,/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Matches exact Philippine hub names or aliases locally for instant area switching,
 * without hijacking cafe names or unrelated cities via loose substring matching.
 */
export function findPresetArea(rawQuery: string): AreaPreset | null {
  const normalized = normalizeAreaText(rawQuery);
  if (normalized.length < 2) return null;

  for (const area of STARTER_AREAS) {
    if (normalizeAreaText(area.name) === normalized) return area;
    if (area.aliases?.some((alias) => normalizeAreaText(alias) === normalized)) {
      return area;
    }
  }

  return null;
}
