"use client";

import { ExternalLink } from "lucide-react";

import { AppleMapsIcon, GoogleMapsIcon } from "@/components/maps-brand-icons";
import { trackAnalyticsEvent } from "@/lib/analytics-client";
import {
  buildAppleMapsDirectionsUrl,
  buildGoogleMapsDirectionsUrl,
} from "@/lib/routing";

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
      <GoogleMapsIcon className="h-4 w-auto shrink-0" />
      <span>Google Maps</span>
      <ExternalLink className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
    </a>
  );
}

export function AppleMapsButton({
  cafeName,
  lat,
  lng,
}: DirectionsButtonProps) {
  const href = buildAppleMapsDirectionsUrl({ lat, lng });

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
      className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-espresso/18 bg-white px-5 text-sm font-semibold text-espresso transition hover:border-espresso/35 hover:bg-stone-50 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30 sm:w-auto"
    >
      <AppleMapsIcon className="h-4 w-auto shrink-0" />
      <span>Apple Maps</span>
      <ExternalLink className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
    </a>
  );
}
