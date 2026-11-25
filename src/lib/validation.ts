import { z } from "zod";

export const outletOptions = ["none", "some", "most", "unsure"] as const;
export const noiseOptions = ["quiet", "moderate", "lively", "unsure"] as const;

export const suggestionSchema = z.object({
  cafeName: z
    .string()
    .trim()
    .min(2, "Please enter the cafe name.")
    .max(120, "That name is too long."),
  address: z
    .string()
    .trim()
    .min(5, "Please enter a street or landmark.")
    .max(300, "That address is too long."),
  city: z.string().trim().min(2).max(80).default("Quezon City"),
  facebookUrl: z
    .string()
    .trim()
    .url("Please paste a valid link.")
    .optional()
    .or(z.literal("")),
  wifiMbps: z.number().min(0).max(10_000).nullable().optional(),
  outletCoverage: z.enum(outletOptions),
  noiseLevel: z.enum(noiseOptions),
  notes: z.string().trim().max(1200).optional().or(z.literal("")),
  evidenceUrl: z
    .string()
    .trim()
    .url("Please paste a valid link.")
    .optional()
    .or(z.literal("")),
  submitterName: z.string().trim().max(80).optional().or(z.literal("")),
  submitterEmail: z
    .string()
    .trim()
    .email("Please enter a valid email.")
    .optional()
    .or(z.literal("")),
});

export type SuggestionInput = z.infer<typeof suggestionSchema>;
