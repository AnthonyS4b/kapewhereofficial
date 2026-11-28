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
    aliases: ["makati", "ayala", "poblacion", "salcedo", "legaspi"],
    lat: 14.5547,
    lng: 121.0244,
  },
  {
    name: "BGC, Taguig",
    tagline: "High Street, Burgos Circle & Uptown",
    aliases: ["bgc", "bonifacio", "taguig", "high street"],
    lat: 14.5515,
    lng: 121.0498,
  },
  {
    name: "Katipunan / QC",
    tagline: "Katipunan, UP Diliman, Maginhawa & Morato",
    aliases: ["qc", "quezon city", "katipunan", "maginhawa", "tomas morato", "diliman"],
    lat: 14.6396,
    lng: 121.0746,
  },
  {
    name: "Taft / Manila",
    tagline: "Taft Ave, Malate, Ermita & España",
    aliases: ["manila", "taft", "malate", "ermita", "españa", "espana", "ust"],
    lat: 14.5648,
    lng: 120.9932,
  },
  {
    name: "Dasmariñas",
    tagline: "Dasmariñas, Aguinaldo Hwy & Cavite",
    aliases: ["dasmarinas", "dasmariñas", "dasma", "cavite"],
    lat: 14.326,
    lng: 120.941,
  },
  {
    name: "Cebu IT Park",
    tagline: "Lahug, IT Park & Cebu City",
    aliases: ["cebu", "it park", "lahug"],
    lat: 10.3304,
    lng: 123.9056,
  },
];

/**
 * Matches common Philippine hub names/aliases locally for instant area switching.
 */
export function findPresetArea(rawQuery: string): AreaPreset | null {
  const normalized = rawQuery.trim().toLowerCase();
  if (normalized.length < 2) return null;

  return (
    STARTER_AREAS.find((area) => {
      if (area.name.toLowerCase().includes(normalized)) return true;
      return area.aliases?.some(
        (alias) => normalized.includes(alias) || alias.includes(normalized),
      );
    }) ?? null
  );
}
