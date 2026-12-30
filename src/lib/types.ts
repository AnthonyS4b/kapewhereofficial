export type OutletCoverage = "none" | "some" | "most";
export type NoiseLevel = "quiet" | "moderate" | "lively";
export type LaptopPolicy = "welcome" | "limited" | "discouraged";
export type PriceBand = 1 | 2 | 3 | 4;

export interface MenuItem {
  name: string;
  price: number;
}

export interface Cafe {
  id: string;
  slug: string;
  name: string;
  description: string;
  address: string;
  neighborhood: string;
  city: string;
  lat: number;
  lng: number;
  priceBand: PriceBand;
  cheapestDrink: number;
  avgDrink: number;
  opensAt: string;
  closesAt: string;
  is24h?: boolean;
  closedDays: string[];
  wifiMbps: number | null;
  outletCoverage: OutletCoverage;
  noiseLevel: NoiseLevel;
  aircon: boolean;
  laptopPolicy: LaptopPolicy;
  timeLimitMins: number | null;
  minSpend: number | null;
  studentDiscount: boolean;
  gcash: boolean;
  seats: number;
  tags: string[];
  menuHighlights: MenuItem[];
  commuteNote: string;
  toneFrom: string;
  toneTo: string;
  verifiedAt: string;
  confirmations: number;
  coverPhotoUrl?: string | null;
  coverPhotoAlt?: string | null;
  isSample?: boolean;
}

export interface WorkScoreBreakdown {
  wifi: number;
  outlets: number;
  noise: number;
  policy: number;
  time: number;
  value: number;
}

export interface WorkScore {
  score: number;
  breakdown: WorkScoreBreakdown;
}

export type SuggestionType = "new_cafe" | "edit" | "closed" | "duplicate";
