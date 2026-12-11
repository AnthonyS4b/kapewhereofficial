export type TravelMode = "walking" | "two_wheeler" | "driving";

const MODE_PARAMS: Record<
  TravelMode,
  { detourFactor: number; speedKmh: number; verb: string }
> = {
  walking: { detourFactor: 1.25, speedKmh: 4.8, verb: "walk" },
  two_wheeler: { detourFactor: 1.28, speedKmh: 30, verb: "ride" },
  driving: { detourFactor: 1.3, speedKmh: 20, verb: "drive" },
};

/**
 * Estimates realistic urban travel time without calling an external routing engine.
 * Applies a street-grid detour multiplier over straight-line distance:
 * walking (~4.8 km/h), two-wheeler (~30 km/h), and city driving (~20 km/h).
 */
export function estimateTravelMinutes(km: number, mode: TravelMode): number {
  const { detourFactor, speedKmh } = MODE_PARAMS[mode];
  const routeKm = km * detourFactor;
  return Math.max(1, Math.round((routeKm / speedKmh) * 60));
}

export function travelModeVerb(mode: TravelMode): string {
  return MODE_PARAMS[mode].verb;
}

export function formatTravelDuration(minutes: number): string {
  const safe = Math.max(1, Math.round(minutes));
  if (safe < 60) return `${safe} min`;
  const hours = Math.floor(safe / 60);
  const rem = safe % 60;
  return rem > 0 ? `${hours} hr ${rem} min` : `${hours} hr`;
}

export function recommendedTravelMode(km: number): TravelMode {
  return km > 2 ? "driving" : "walking";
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
