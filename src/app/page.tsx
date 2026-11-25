import CafeExplorer from "@/components/cafe-explorer";
import { cafes } from "@/lib/cafes";

export default function Home() {
  return <CafeExplorer cafes={cafes} />;
}
