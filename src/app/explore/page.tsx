import type { Metadata } from "next";
import CafeExplorer from "@/components/cafe-explorer";
import { getPublishedCafes } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Explore Map",
  description:
    "Interactive cafe map with live Philippine open hours, work-friendly filters, OpenStreetMap spots, and turn-by-turn walking or driving directions.",
};

export default async function ExplorePage() {
  const cafes = await getPublishedCafes();

  return <CafeExplorer cafes={cafes} />;
}
