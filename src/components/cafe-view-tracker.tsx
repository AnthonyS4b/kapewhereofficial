"use client";

import { useEffect } from "react";
import { trackAnalyticsEvent } from "@/lib/analytics-client";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function CafeViewTracker({
  cafeId,
  cafeName,
  city,
  lat,
  lng,
}: {
  cafeId: string;
  cafeName: string;
  city: string;
  lat: number;
  lng: number;
}) {
  useEffect(() => {
    trackAnalyticsEvent({
      eventType: "cafe_view",
      cafeId: UUID_RE.test(cafeId) ? cafeId : null,
      spotKey: cafeId,
      cafeName,
      locationLabel: city,
      lat,
      lng,
    });
  }, [cafeId, cafeName, city, lat, lng]);

  return null;
}
