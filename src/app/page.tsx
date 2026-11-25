import CafeExplorer from "@/components/cafe-explorer";
import { getPublishedCafes } from "@/lib/queries";

export default async function Home() {
  const cafes = await getPublishedCafes();

  return <CafeExplorer cafes={cafes} />;
}
