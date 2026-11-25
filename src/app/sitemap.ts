import type { MetadataRoute } from "next";
import { getPublishedCafes } from "@/lib/queries";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const cafes = await getPublishedCafes();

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
