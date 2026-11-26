"use client";

import { Navigation } from "lucide-react";

import { START_DIRECTIONS_EVENT } from "@/lib/routing";

export function DirectionsButton() {
  return (
    <a
      href="#directions"
      onClick={() => {
        window.dispatchEvent(new Event(START_DIRECTIONS_EVENT));
      }}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90"
    >
      <Navigation className="size-4" />
      Directions
    </a>
  );
}
