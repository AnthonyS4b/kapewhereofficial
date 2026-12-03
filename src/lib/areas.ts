export type AreaRegion =
  | "Metro Manila"
  | "Luzon Provinces"
  | "Visayas & Mindanao";

export const AREA_REGIONS: readonly AreaRegion[] = [
  "Metro Manila",
  "Luzon Provinces",
  "Visayas & Mindanao",
];

export interface AreaPreset {
  name: string;
  region: AreaRegion;
  tagline: string;
  aliases?: readonly string[];
  lat: number;
  lng: number;
}

export const PH_COFFEE_CORRIDORS: readonly AreaPreset[] = [
  {
    name: "Makati CBD",
    region: "Metro Manila",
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
    region: "Metro Manila",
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
    region: "Metro Manila",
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
    region: "Metro Manila",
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
    name: "Ortigas / Pasig",
    region: "Metro Manila",
    tagline: "Ortigas Center, Kapitolyo & Greenfield",
    aliases: [
      "ortigas",
      "ortigas center",
      "pasig",
      "pasig city",
      "kapitolyo",
      "greenfield",
      "mandaluyong",
    ],
    lat: 14.5869,
    lng: 121.0614,
  },
  {
    name: "Alabang / South",
    region: "Metro Manila",
    tagline: "Filinvest City, Molito & BF Parañaque",
    aliases: [
      "alabang",
      "muntinlupa",
      "filinvest",
      "molito",
      "paranaque",
      "bf homes",
      "las pinas",
    ],
    lat: 14.4195,
    lng: 121.0419,
  },
  {
    name: "Dasmariñas",
    region: "Luzon Provinces",
    tagline: "Dasmariñas, Aguinaldo Hwy & Imus, Cavite",
    aliases: [
      "dasmarinas",
      "dasmarinas city",
      "dasma",
      "cavite",
      "imus",
      "bacoor",
    ],
    lat: 14.326,
    lng: 120.941,
  },
  {
    name: "Tagaytay, Cavite",
    region: "Luzon Provinces",
    tagline: "Tagaytay Ridge, Silang & Nuvali edge",
    aliases: [
      "tagaytay",
      "tagaytay city",
      "silang",
      "alfonso",
    ],
    lat: 14.1153,
    lng: 120.9621,
  },
  {
    name: "Los Baños, Laguna",
    region: "Luzon Provinces",
    tagline: "UPLB Grove, Calamba & Sta. Rosa, Laguna",
    aliases: [
      "los banos",
      "uplb",
      "laguna",
      "calamba",
      "sta rosa",
      "santa rosa",
      "nuvali",
    ],
    lat: 14.1674,
    lng: 121.2435,
  },
  {
    name: "Lipa, Batangas",
    region: "Luzon Provinces",
    tagline: "Lipa City, Batangas City & Sto. Tomas",
    aliases: [
      "lipa",
      "lipa city",
      "batangas",
      "batangas city",
      "sto tomas",
      "tanauan",
    ],
    lat: 13.9411,
    lng: 121.1631,
  },
  {
    name: "Baguio City, Benguet",
    region: "Luzon Provinces",
    tagline: "Session Rd, Burnham, Camp John Hay & La Trinidad",
    aliases: [
      "baguio",
      "baguio city",
      "benguet",
      "session road",
      "la trinidad",
    ],
    lat: 16.4119,
    lng: 120.5934,
  },
  {
    name: "Angeles / Clark, Pampanga",
    region: "Luzon Provinces",
    tagline: "Nepo Quad, Clark Freeport & San Fernando",
    aliases: [
      "angeles",
      "angeles city",
      "clark",
      "pampanga",
      "san fernando",
      "san fernando pampanga",
    ],
    lat: 15.145,
    lng: 120.5887,
  },
  {
    name: "Cebu IT Park",
    region: "Visayas & Mindanao",
    tagline: "Lahug, IT Park, Banilad & Cebu City",
    aliases: [
      "cebu",
      "cebu city",
      "it park",
      "it park cebu",
      "lahug",
      "banilad",
      "mandaue",
    ],
    lat: 10.3304,
    lng: 123.9056,
  },
  {
    name: "Iloilo City",
    region: "Visayas & Mindanao",
    tagline: "Mandurriao, Festive Walk, Jaro & Iloilo",
    aliases: [
      "iloilo",
      "iloilo city",
      "mandurriao",
      "jaro",
      "iloilo business park",
    ],
    lat: 10.7031,
    lng: 122.5515,
  },
  {
    name: "Bacolod City",
    region: "Visayas & Mindanao",
    tagline: "Lacson St, Art District & Negros Occidental",
    aliases: [
      "bacolod",
      "bacolod city",
      "lacson",
      "negros occidental",
    ],
    lat: 10.6765,
    lng: 122.9509,
  },
  {
    name: "Davao City",
    region: "Visayas & Mindanao",
    tagline: "Poblacion, Torres St, Matina & Lanang",
    aliases: [
      "davao",
      "davao city",
      "matina",
      "lanang",
      "torres davao",
    ],
    lat: 7.0644,
    lng: 125.6079,
  },
  {
    name: "Cagayan de Oro",
    region: "Visayas & Mindanao",
    tagline: "Divisoria, Uptown & Misamis Oriental",
    aliases: [
      "cdo",
      "cagayan de oro",
      "cagayan de oro city",
      "misamis oriental",
    ],
    lat: 8.4772,
    lng: 124.6459,
  },
  {
    name: "Dumaguete, Negros Or.",
    region: "Visayas & Mindanao",
    tagline: "Rizal Blvd, Silliman & Valencia",
    aliases: [
      "dumaguete",
      "dumaguete city",
      "negros oriental",
      "silliman",
    ],
    lat: 9.3068,
    lng: 123.3054,
  },
];

// Compact set for tight pill bars, modals, and quick starter buttons
export const STARTER_AREAS: readonly AreaPreset[] = [
  PH_COFFEE_CORRIDORS[0],
  PH_COFFEE_CORRIDORS[1],
  PH_COFFEE_CORRIDORS[2],
  PH_COFFEE_CORRIDORS[3],
  PH_COFFEE_CORRIDORS[6],
  PH_COFFEE_CORRIDORS[12],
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
 * Matches exact Philippine city, province, or hub names locally for instant area switching,
 * without hijacking cafe names or unrelated queries via loose substring matching.
 */
export function findPresetArea(rawQuery: string): AreaPreset | null {
  const normalized = normalizeAreaText(rawQuery);
  if (normalized.length < 2) return null;

  for (const area of PH_COFFEE_CORRIDORS) {
    if (normalizeAreaText(area.name) === normalized) return area;
    if (area.aliases?.some((alias) => normalizeAreaText(alias) === normalized)) {
      return area;
    }
  }

  return null;
}
