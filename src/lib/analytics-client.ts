"use client";

export interface ClientAnalyticsPayload {
  eventType: "cafe_view" | "location_search" | "directions_request" | "page_view";
  cafeId?: string | null;
  spotKey?: string | null;
  cafeName?: string | null;
  searchQuery?: string | null;
  locationLabel?: string | null;
  lat?: number | null;
  lng?: number | null;
}

const recentSent = new Map<string, number>();

export function trackAnalyticsEvent(payload: ClientAnalyticsPayload) {
  if (typeof window === "undefined") return;

  const dedupeKey = [
    payload.eventType,
    payload.cafeId ?? "",
    payload.spotKey ?? "",
    payload.searchQuery ?? "",
    payload.locationLabel ?? "",
  ].join("|");

  const now = Date.now();
  const prev = recentSent.get(dedupeKey);
  if (prev && now - prev < 5000) return;
  recentSent.set(dedupeKey, now);

  if (recentSent.size > 100) {
    for (const [k, ts] of recentSent.entries()) {
      if (now - ts > 15000) recentSent.delete(k);
    }
  }

  const body = JSON.stringify(payload);
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/analytics/track", blob)) return;
    }
    void fetch("/api/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Analytics must never interrupt user browsing.
  }
}
