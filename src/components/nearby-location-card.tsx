"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Landmark,
  MapPin,
  TrainFront,
} from "lucide-react";
import type { NearbyLandmark } from "@/app/api/nearby-landmarks/route";
import { formatDistance } from "@/lib/cafes";

const MiniPinMap = dynamic(() => import("@/components/mini-pin-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[172px] w-full place-items-center bg-[#e9e3d8] text-xs font-medium text-espresso/60 dark:bg-[#251d17] dark:text-[#b8a998]">
      Loading map preview…
    </div>
  ),
});

interface NearbyLocationCardProps {
  cafe: {
    name: string;
    lat: number;
    lng: number;
  };
  fullAddress: string;
  suggestHref: string;
}

export default function NearbyLocationCard({
  cafe,
  fullAddress,
  suggestHref,
}: NearbyLocationCardProps) {
  const [items, setItems] = useState<NearbyLandmark[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      lat: String(cafe.lat),
      lng: String(cafe.lng),
      exclude: cafe.name,
    });

    fetch(`/api/nearby-landmarks?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return { items: [] as NearbyLandmark[] };
        return (await res.json()) as { items?: NearbyLandmark[] };
      })
      .then((json) => {
        if (!controller.signal.aborted) {
          setItems(Array.isArray(json.items) ? json.items : []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setItems([]);
        }
      });

    return () => controller.abort();
  }, [cafe.lat, cafe.lng, cafe.name]);

  return (
    <div className="rounded-xl border border-espresso/14 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612]">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
          Area &amp; transit
        </h2>
        <span className="font-mono text-[11px] tabular-nums text-espresso/55 dark:text-[#b8a998]">
          {cafe.lat.toFixed(4)}°N, {cafe.lng.toFixed(4)}°E
        </span>
      </div>

      <div className="mt-3 overflow-hidden rounded-lg border border-espresso/12 dark:border-white/12">
        <MiniPinMap lat={cafe.lat} lng={cafe.lng} cafeName={cafe.name} />
      </div>
      <p className="mt-1.5 text-[10px] text-espresso/50 dark:text-[#b8a998]/75">
        Map preview via{" "}
        <a
          href="https://openfreemap.org"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
        >
          OpenFreeMap
        </a>{" "}
        · © OpenStreetMap
      </p>

      <div className="mt-3.5 border-t border-espresso/10 pt-3.5 dark:border-white/10">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-espresso/60 dark:text-[#b8a998]">
          Nearby transit &amp; landmarks
        </p>

        {items === null ? (
          <div className="mt-2.5 space-y-2" aria-busy="true">
            <div className="h-8 animate-pulse rounded-lg bg-stone-100 dark:bg-[#251d17]" />
            <div className="h-8 animate-pulse rounded-lg bg-stone-100 dark:bg-[#251d17]" />
          </div>
        ) : items.length > 0 ? (
          <ul className="mt-2.5 divide-y divide-espresso/8 dark:divide-white/8">
            {items.map((item) => {
              const Icon = item.kind === "transit" ? TrainFront : Landmark;
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 py-2 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Icon
                      className="size-3.5 shrink-0 text-caramel dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-espresso/55 dark:text-[#b8a998]">
                        {item.category}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-medium tabular-nums text-espresso/65 dark:text-[#b8a998]">
                    {formatDistance(item.distanceKm)}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-2 space-y-2">
            <p className="flex items-start gap-1.5 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
              <MapPin
                className="mt-0.5 size-3.5 shrink-0 text-caramel dark:text-amber-400"
                aria-hidden="true"
              />
              <span>{fullAddress}</span>
            </p>
            <Link
              href={suggestHref}
              className="inline-flex items-center gap-1 text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
            >
              Add a nearby jeep/MRT stop or landmark
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
