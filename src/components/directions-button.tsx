"use client";

import { ExternalLink, Navigation } from "lucide-react";

import { trackAnalyticsEvent } from "@/lib/analytics-client";
import { buildGoogleMapsDirectionsUrl } from "@/lib/routing";

interface DirectionsButtonProps {
  cafeName: string;
  lat: number;
  lng: number;
}

export function DirectionsButton({
  cafeName,
  lat,
  lng,
}: DirectionsButtonProps) {
  const href = buildGoogleMapsDirectionsUrl({ lat, lng });

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        trackAnalyticsEvent({
          eventType: "directions_request",
          cafeName,
          lat,
          lng,
        });
      }}
      className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 sm:w-auto"
    >
      <Navigation className="size-4 shrink-0 text-amber-300 dark:text-[#14100d]" />
      <span>Directions</span>
      <ExternalLink className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
    </a>
  );
}
