import type { MetadataRoute } from "next";
import { cafes } from "@/lib/cafes";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  return [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${siteUrl}/suggest`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    ...cafes.map((cafe) => ({
      url: `${siteUrl}/cafes/${cafe.slug}`,
      lastModified: new Date(cafe.verifiedAt),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
