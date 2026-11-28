import { z } from "zod";

export const outletOptions = ["none", "some", "most", "unsure"] as const;
export const noiseOptions = ["quiet", "moderate", "lively", "unsure"] as const;

export const suggestionSchema = z
  .object({
    type: z.enum(["new_cafe", "edit"]).default("new_cafe"),
    cafeSlug: z.string().trim().max(120).optional().or(z.literal("")),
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
    city: z.string().trim().max(80).optional().or(z.literal("")),
    lat: z.number().min(-90).max(90).nullable().optional(),
    lng: z.number().min(-180).max(180).nullable().optional(),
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
  })
  .superRefine((data, ctx) => {
    if (data.type === "edit" && !data.cafeSlug) {
      ctx.addIssue({
        code: "custom",
        path: ["cafeSlug"],
        message: "Missing cafe reference.",
      });
    }
  });

export type SuggestionInput = z.infer<typeof suggestionSchema>;
