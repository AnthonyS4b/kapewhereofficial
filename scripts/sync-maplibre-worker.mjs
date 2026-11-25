// Copies the MapLibre worker into /public so the browser can load it.
// Next's bundler does not resolve MapLibre's inline worker URL, so the map
// points at /maplibre/maplibre-gl-worker.mjs (see src/components/cafe-map.tsx).
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(
  root,
  "node_modules",
  "maplibre-gl",
  "dist",
  "maplibre-gl-worker.mjs",
);
const target = join(root, "public", "maplibre", "maplibre-gl-worker.mjs");

mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
console.log(`Synced MapLibre worker to ${target}`);
