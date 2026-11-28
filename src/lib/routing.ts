export type TravelMode = "walking" | "driving";

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  /** [lng, lat] start coordinate for this maneuver, when available. */
  location?: [number, number];
}

export interface RouteResult {
  mode: TravelMode;
  distanceMeters: number;
  durationSeconds: number;
  /** [lng, lat] pairs, ready for MapLibre. */
  geometry: [number, number][];
  steps: RouteStep[];
  provider: string;
}

export const START_DIRECTIONS_EVENT = "kapewhere:start-directions";

/**
 * Decodes a Valhalla polyline6 shape into [lng, lat] pairs.
 * Valhalla returns six decimal places by default; MapLibre expects lng first.
 */
export function decodePolyline6(encoded: string): [number, number][] {
  const coordinates: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let result = 1;
    let shift = 0;
    let byte: number;

    do {
      byte = encoded.charCodeAt(index++) - 63 - 1;
      result += byte << shift;
      shift += 5;
    } while (byte >= 0x1f);

    lat += result & 1 ? ~(result >> 1) : result >> 1;

    result = 1;
    shift = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63 - 1;
      result += byte << shift;
      shift += 5;
    } while (byte >= 0x1f);

    lng += result & 1 ? ~(result >> 1) : result >> 1;

    coordinates.push([lng / 1_000_000, lat / 1_000_000]);
  }

  return coordinates;
}
