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
  image: string;
  imageAlt: string;
  aliases?: readonly string[];
  lat: number;
  lng: number;
}

export const PH_COFFEE_CORRIDORS: readonly AreaPreset[] = [
  {
    name: "Makati CBD",
    region: "Metro Manila",
    tagline: "Salcedo, Legaspi, Ayala & Poblacion",
    image: "/images/corridors/makati-cbd.jpg",
    imageAlt: "Ayala Avenue and Makati Avenue financial district skyline",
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
    image: "/images/corridors/bgc-taguig.jpg",
    imageAlt: "Bonifacio Global City modern towers in Taguig",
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
    image: "/images/corridors/katipunan-qc.jpg",
    imageAlt: "Quezon City aerial view around Quezon Memorial Circle and Commonwealth",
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
    image: "/images/corridors/taft-manila.jpg",
    imageAlt: "Manila Bay and Roxas Boulevard skyline in Malate, Manila",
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
    image: "/images/corridors/ortigas-pasig.jpg",
    imageAlt: "Ortigas Center commercial skyline along EDSA and Ortigas Avenue",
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
    image: "/images/corridors/alabang-south.jpg",
    imageAlt: "Filinvest City and Alabang corridor skyline in Muntinlupa",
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
    image: "/images/corridors/dasmarinas-cavite.jpg",
    imageAlt: "Historic civic landmark in Dasmariñas City, Cavite",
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
    image: "/images/corridors/tagaytay-cavite.jpg",
    imageAlt: "Taal Lake and Volcano viewed from Tagaytay Ridge, Cavite",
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
    image: "/images/corridors/los-banos-laguna.jpg",
    imageAlt: "Mount Makiling rising behind Los Baños, Laguna",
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
    image: "/images/corridors/lipa-batangas.jpg",
    imageAlt: "Lipa City urban corridor skyline in Batangas",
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
    image: "/images/corridors/baguio-benguet.jpg",
    imageAlt: "Pine-lined Burnham Park and Baguio City hills in Benguet",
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
    image: "/images/corridors/angeles-pampanga.jpg",
    imageAlt: "Historic civic architecture in Pampanga",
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
    image: "/images/corridors/cebu-it-park.jpg",
    imageAlt: "Cebu IT Park towers at dusk in Lahug, Cebu City",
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
    image: "/images/corridors/iloilo-city.jpg",
    imageAlt: "Iloilo River and Mandurriao business skyline in Iloilo City",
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
    image: "/images/corridors/bacolod-city.jpg",
    imageAlt: "San Sebastian Cathedral and downtown Bacolod City plaza",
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
    image: "/images/corridors/davao-city.jpg",
    imageAlt: "Poblacion District skyline in Davao City",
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
    image: "/images/corridors/cagayan-de-oro.jpg",
    imageAlt: "Poblacion avenue and Cagayan de Oro cityscape",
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
    image: "/images/corridors/dumaguete-negros.jpg",
    imageAlt: "Historic Dumaguete Belfry and downtown park in Negros Oriental",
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
