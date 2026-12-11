export type TravelMode = "walking" | "driving";

/**
 * Estimates point-to-point travel time without calling an external routing engine.
 * Walking assumes ~4.5 km/h; city driving assumes ~22 km/h.
 */
export function estimateTravelMinutes(km: number, mode: TravelMode): number {
  const speedKmh = mode === "walking" ? 4.5 : 22;
  return Math.max(1, Math.round((km / speedKmh) * 60));
}

export function recommendedTravelMode(km: number): TravelMode {
  return km > 3 ? "driving" : "walking";
}

export function buildGoogleMapsDirectionsUrl(
  destination: { lat: number; lng: number },
  origin?: { lat: number; lng: number } | null,
  mode: TravelMode = "walking",
  navigate = true,
): string {
  const params = new URLSearchParams({
    api: "1",
    destination: `${destination.lat},${destination.lng}`,
    travelmode: mode === "walking" ? "walking" : "driving",
  });

  if (origin) {
    params.set("origin", `${origin.lat},${origin.lng}`);
  }

  if (navigate) {
    params.set("dir_action", "navigate");
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildAppleMapsDirectionsUrl(
  destination: { lat: number; lng: number },
  origin?: { lat: number; lng: number } | null,
  mode: TravelMode = "walking",
): string {
  const params = new URLSearchParams({
    daddr: `${destination.lat},${destination.lng}`,
    dirflg: mode === "walking" ? "w" : "d",
  });

  if (origin) {
    params.set("saddr", `${origin.lat},${origin.lng}`);
  }

  return `https://maps.apple.com/?${params.toString()}`;
}
