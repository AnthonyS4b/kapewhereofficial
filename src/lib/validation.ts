import { z } from "zod";

export const outletOptions = ["none", "some", "most", "unsure"] as const;
export const noiseOptions = ["quiet", "moderate", "lively", "unsure"] as const;

const optionalHttpUrl = z
  .string()
  .trim()
  .max(2048, "That link is too long.")
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const parsed = new URL(value);
        return (
          (parsed.protocol === "http:" || parsed.protocol === "https:") &&
          parsed.hostname.length > 0
        );
      } catch {
        return false;
      }
    },
    { message: "Please paste a valid http:// or https:// link." },
  )
  .optional()
  .transform((value) => value ?? "");

const optionalEmail = z
  .string()
  .trim()
  .max(254, "That email is too long.")
  .refine((value) => !value || z.email().safeParse(value).success, {
    message: "Please enter a valid email.",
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
      .min(2, "Please enter the cafe name.")
      .max(120, "That name is too long."),
    address: z
      .string()
      .trim()
      .min(5, "Please enter a street or landmark.")
      .max(300, "That address is too long."),
    city: z.string().trim().max(80).optional().or(z.literal("")),
    lat: z.number().finite().min(-90).max(90).nullable().optional(),
    lng: z.number().finite().min(-180).max(180).nullable().optional(),
    facebookUrl: optionalHttpUrl,
    wifiMbps: z.number().finite().min(0).max(10_000).nullable().optional(),
    outletCoverage: z.enum(outletOptions),
    noiseLevel: z.enum(noiseOptions),
    notes: z.string().trim().max(1200).optional().or(z.literal("")),
    evidenceUrl: optionalHttpUrl,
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
  });

export type SuggestionInput = z.infer<typeof suggestionSchema>;
