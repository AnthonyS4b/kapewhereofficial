import { z } from "zod";

export const CAFE_STATUSES = [
  "draft",
  "published",
  "temporarily_closed",
  "closed",
  "archived",
] as const;

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const SPOT_KEY_RE = /^[a-zA-Z0-9:_-]{1,160}$/;

export function safeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname.length > 0
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const optionalHttpUrl = z
  .string()
  .trim()
  .max(2048, "URL is too long.")
  .refine((value) => !value || safeHttpUrl(value) !== null, {
    message: "Use a valid http:// or https:// URL.",
  })
  .nullable()
  .optional()
  .transform((value) => {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  });

const optionalTime = z
  .string()
  .trim()
  .refine(
    (val) => !val || /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(val),
    {
      message: "Use HH:MM 24-hour time format (00:00 to 23:59).",
    },
  )
  .nullable()
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    return val ? val.slice(0, 5) : null;
  });

export const adminCafeSchema = z.object({
  name: z.string().trim().min(2, "Cafe name is required.").max(140),
  slug: z
    .string()
    .trim()
    .max(140)
    .regex(
      /^(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/,
      "Slug must start and end with a letter or number and only use lowercase letters, numbers, and single hyphens.",
    )
    .optional()
    .or(z.literal("")),
  description: z.string().trim().max(2000).nullable().optional(),
  addressLine: z.string().trim().min(3, "Address is required.").max(300),
  barangay: z.string().trim().max(120).nullable().optional(),
  city: z.string().trim().min(2, "City is required.").max(100),
  province: z.string().trim().max(100).nullable().optional(),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  priceBand: z.number().int().min(1).max(4).default(2),
  cheapestDrink: z.number().finite().min(0).max(50000).nullable().optional(),
  avgDrink: z.number().finite().min(0).max(50000).nullable().optional(),
  opensAt: optionalTime,
  closesAt: optionalTime,
  is24h: z.boolean().default(false),
  closedDays: z.array(z.enum(WEEKDAYS)).default([]),
  phone: z.string().trim().max(60).nullable().optional(),
  facebookUrl: optionalHttpUrl,
  instagramUrl: optionalHttpUrl,
  status: z.enum(CAFE_STATUSES).default("published"),
  confirmations: z.number().int().min(0).max(100000).default(1),
  wifiMbps: z.number().finite().min(0).max(10000).nullable().optional(),
  outletCoverage: z.enum(["none", "some", "most"]).default("some"),
  noiseLevel: z.enum(["quiet", "moderate", "lively"]).default("moderate"),
  aircon: z.boolean().default(true),
  laptopPolicy: z.enum(["welcome", "limited", "discouraged"]).default("welcome"),
  timeLimitMins: z.number().int().min(0).max(1440).nullable().optional(),
  minSpend: z.number().finite().min(0).max(50000).nullable().optional(),
  studentDiscount: z.boolean().default(false),
  gcash: z.boolean().default(true),
  seats: z.number().int().min(0).max(2000).default(20),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  commuteNote: z.string().trim().max(600).nullable().optional(),
  toneFrom: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  toneTo: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

export type AdminCafeInput = z.infer<typeof adminCafeSchema>;

export const adminSuggestionActionSchema = z.object({
  action: z.enum(["approve", "reject", "needs_info"]),
  adminNote: z.string().trim().max(1000).optional().default(""),
  publishOverrides: z
    .object({
      name: z.string().trim().min(2).max(140).optional(),
      slug: z
        .string()
        .trim()
        .max(140)
        .regex(/^(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/)
        .optional(),
      addressLine: z.string().trim().min(3).max(300).optional(),
      barangay: z.string().trim().max(120).nullable().optional(),
      city: z.string().trim().min(2).max(100).optional(),
      lat: z.number().finite().min(-90).max(90).optional(),
      lng: z.number().finite().min(-180).max(180).optional(),
      description: z.string().trim().max(2000).optional(),
      opensAt: optionalTime,
      closesAt: optionalTime,
      is24h: z.boolean().optional(),
      priceBand: z.number().int().min(1).max(4).optional(),
      wifiMbps: z.number().finite().min(0).max(10000).nullable().optional(),
      outletCoverage: z.enum(["none", "some", "most"]).optional(),
      noiseLevel: z.enum(["quiet", "moderate", "lively"]).optional(),
      aircon: z.boolean().optional(),
      facebookUrl: optionalHttpUrl,
    })
    .optional(),
});

export const adminUserActionSchema = z.object({
  action: z.enum(["suspend", "reactivate"]),
  reason: z.string().trim().max(500).optional().default(""),
});

export const adminReportActionSchema = z.object({
  status: z.enum(["open", "investigating", "resolved", "dismissed"]),
  resolutionNote: z.string().trim().max(1000).optional().default(""),
});

export const analyticsTrackSchema = z.object({
  eventType: z.enum([
    "cafe_view",
    "location_search",
    "directions_request",
    "page_view",
  ]),
  cafeId: z.string().uuid().nullable().optional(),
  spotKey: z.string().trim().max(180).nullable().optional(),
  cafeName: z.string().trim().max(160).nullable().optional(),
  searchQuery: z.string().trim().max(120).nullable().optional(),
  locationLabel: z.string().trim().max(120).nullable().optional(),
  lat: z.number().finite().min(-90).max(90).nullable().optional(),
  lng: z.number().finite().min(-180).max(180).nullable().optional(),
});

export const publicReportSchema = z.object({
  cafeId: z.string().uuid().nullable().optional(),
  spotKey: z.string().trim().max(180).nullable().optional(),
  cafeName: z.string().trim().min(2).max(140),
  category: z.enum([
    "incorrect_hours",
    "wrong_location",
    "wrong_specs",
    "permanently_closed",
    "duplicate",
    "other",
  ]),
  description: z.string().trim().min(8).max(1200),
});

export function slugifyCafeName(name: string, city?: string | null): string {
  const base = [name, city]
    .filter(Boolean)
    .join(" ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 88);

  return base || `cafe-${Date.now().toString(36)}`;
}

/**
 * Escapes a CSV cell and neutralizes spreadsheet formula prefixes (=, +, -, @, leading control/space triggers).
 */
export function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? String(raw) : "";
  }
  const str = String(raw);
  const safe = /^[\t\r\n]|^\s*[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}
