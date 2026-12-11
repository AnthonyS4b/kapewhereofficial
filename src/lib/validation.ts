import { z } from "zod";
import { MAX_UPLOAD_PHOTOS } from "@/lib/cafe-photos";

export const outletOptions = ["none", "some", "most", "unsure"] as const;
export const noiseOptions = ["quiet", "moderate", "lively", "unsure"] as const;
export const wifiStatusOptions = ["available", "none", "unsure"] as const;
export const laptopPolicyOptions = [
  "welcome",
  "limited",
  "discouraged",
  "unsure",
] as const;
export const weekdayOptions = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export const PH_BOUNDS = {
  minLat: 4.2,
  maxLat: 21.5,
  minLng: 116.0,
  maxLng: 127.2,
} as const;

export function isWithinPhilippines(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  return (
    lat >= PH_BOUNDS.minLat &&
    lat <= PH_BOUNDS.maxLat &&
    lng >= PH_BOUNDS.minLng &&
    lng <= PH_BOUNDS.maxLng
  );
}

export function normalizeHttpUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

/**
 * Extracts latitude and longitude from pasted Google Maps URLs or plain "lat, lng" pairs.
 * Returns null if no valid Philippine coordinate pair can be parsed.
 */
export function extractCoordsFromInput(
  raw: string,
): { lat: number; lng: number } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const patterns = [
    /^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/,
    /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/,
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
    /[?&](?:q|ll|destination)=(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (isWithinPhilippines(lat, lng)) {
      return {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
    }
  }

  return null;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(normalizeHttpUrlInput(value));
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname.includes(".")
    );
  } catch {
    return false;
  }
}

const optionalHttpUrl = z
  .string()
  .trim()
  .max(2048, "That link is too long.")
  .refine((value) => !value || isValidHttpUrl(value), {
    message: "Please paste a valid website or social link (e.g. https://…).",
  })
  .optional()
  .transform((value) => (value ? normalizeHttpUrlInput(value) : ""));

const optionalEmail = z
  .string()
  .trim()
  .max(254, "That email is too long.")
  .refine((value) => !value || z.email().safeParse(value).success, {
    message: "Please enter a valid email.",
  })
  .optional()
  .transform((value) => value ?? "");

const optionalTime24h = z
  .string()
  .trim()
  .refine((value) => !value || /^([01]\d|2[0-3]):[0-5]\d$/.test(value), {
    message: "Use HH:MM 24-hour time.",
  })
  .optional()
  .transform((value) => value ?? "");

export const suggestionSchema = z
  .object({
    type: z.enum(["new_cafe", "edit"]).default("new_cafe"),
    cafeSlug: z.string().trim().max(120).optional().or(z.literal("")),
    spotKey: z
      .string()
      .trim()
      .max(160)
      .regex(/^[a-zA-Z0-9:_-]*$/, "Invalid spot reference.")
      .optional()
      .or(z.literal("")),
    cafeName: z
      .string()
      .trim()
      .min(2, "Please enter the cafe name (at least 2 characters).")
      .max(120, "Cafe name must be 120 characters or fewer."),
    address: z
      .string()
      .trim()
      .min(5, "Please enter a street address or landmark.")
      .max(300, "Address must be 300 characters or fewer."),
    city: z
      .string()
      .trim()
      .max(80, "City name must be 80 characters or fewer.")
      .optional()
      .or(z.literal("")),
    lat: z.number().finite().min(-90).max(90).nullable().optional(),
    lng: z.number().finite().min(-180).max(180).nullable().optional(),
    facebookUrl: optionalHttpUrl,
    wifiStatus: z.enum(wifiStatusOptions).default("unsure"),
    wifiMbps: z
      .number()
      .finite()
      .min(0, "Wi-Fi speed cannot be negative.")
      .max(10_000, "Wi-Fi speed looks too high (max 10,000 Mbps).")
      .nullable()
      .optional(),
    outletCoverage: z.enum(outletOptions),
    noiseLevel: z.enum(noiseOptions),
    opensAt: optionalTime24h,
    closesAt: optionalTime24h,
    is24h: z.boolean().default(false),
    closedDays: z.array(z.enum(weekdayOptions)).max(7).default([]),
    cheapestDrink: z
      .number()
      .finite()
      .min(0, "Price cannot be negative.")
      .max(50_000, "Price looks too high.")
      .nullable()
      .optional(),
    minSpend: z
      .number()
      .finite()
      .min(0, "Minimum spend cannot be negative.")
      .max(50_000, "Minimum spend looks too high.")
      .nullable()
      .optional(),
    laptopPolicy: z.enum(laptopPolicyOptions).default("unsure"),
    timeLimitMins: z
      .number()
      .int("Time limit must be a whole number of minutes.")
      .min(0, "Time limit cannot be negative.")
      .max(1_440, "Time limit cannot exceed 24 hours (1,440 mins).")
      .nullable()
      .optional(),
    aircon: z.boolean().nullable().optional(),
    seats: z
      .number()
      .int("Seat count must be a whole number.")
      .min(1, "Seat count must be at least 1.")
      .max(2_000, "Seat count looks too high.")
      .nullable()
      .optional(),
    commuteNote: z
      .string()
      .trim()
      .max(600, "Commute tip must be 600 characters or fewer.")
      .optional()
      .or(z.literal("")),
    notes: z
      .string()
      .trim()
      .max(1200, "Notes must be 1,200 characters or fewer.")
      .optional()
      .or(z.literal("")),
    evidenceUrl: optionalHttpUrl,
    photos: z
      .array(
        z.object({
          storagePath: z.string().trim().min(3).max(300),
          caption: z.string().trim().max(180).optional().default(""),
        }),
      )
      .max(MAX_UPLOAD_PHOTOS, `Upload at most ${MAX_UPLOAD_PHOTOS} photos.`)
      .default([]),
    submitterName: z.string().trim().max(80).optional().or(z.literal("")),
    submitterEmail: optionalEmail,
  })
  .superRefine((data, ctx) => {
    if (data.type === "edit" && !data.cafeSlug) {
      ctx.addIssue({
        code: "custom",
        path: ["cafeSlug"],
        message: "Missing cafe reference.",
      });
    }

    if (data.type === "new_cafe" && (!data.city || data.city.trim().length < 2)) {
      ctx.addIssue({
        code: "custom",
        path: ["city"],
        message: "Please enter the city or municipality.",
      });
    }

    const hasLat = data.lat !== null && data.lat !== undefined;
    const hasLng = data.lng !== null && data.lng !== undefined;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: "custom",
        path: ["lat"],
        message: "Both latitude and longitude are required when pinning a map location.",
      });
    } else if (hasLat && hasLng && !isWithinPhilippines(data.lat!, data.lng!)) {
      ctx.addIssue({
        code: "custom",
        path: ["lat"],
        message: "Map pin coordinates must fall within the Philippines.",
      });
    }

    if (
      data.wifiStatus === "available" &&
      data.wifiMbps !== null &&
      data.wifiMbps !== undefined &&
      data.wifiMbps <= 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["wifiMbps"],
        message: "Enter a speed above 0 Mbps, or choose No Wi-Fi.",
      });
    }

    if (!data.is24h) {
      const hasOpen = Boolean(data.opensAt);
      const hasClose = Boolean(data.closesAt);
      if (hasOpen !== hasClose) {
        ctx.addIssue({
          code: "custom",
          path: [hasOpen ? "closesAt" : "opensAt"],
          message: "Please provide both opening and closing times.",
        });
      }
    }
  });

export type SuggestionInput = z.infer<typeof suggestionSchema>;
