"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

const STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ??
  "https://tiles.openfreemap.org/styles/liberty";

interface MiniPinMapProps {
  lat: number;
  lng: number;
  cafeName: string;
}

export default function MiniPinMap({ lat, lng, cafeName }: MiniPinMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container,
      style: STYLE_URL,
      center: [lng, lat],
      zoom: 15.6,
      interactive: false,
      attributionControl: false,
    });

    const el = document.createElement("div");
    el.setAttribute("aria-label", `${cafeName} map pin`);
    el.style.width = "22px";
    el.style.height = "22px";
    el.style.borderRadius = "9999px";
    el.style.background = "#231a12";
    el.style.border = "3px solid #faf7f2";
    el.style.boxShadow =
      "0 0 0 4px rgba(180, 83, 9, 0.25), 0 4px 10px rgba(35, 26, 18, 0.35)";

    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([lng, lat])
      .addTo(map);

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [cafeName, lat, lng]);

  return (
    <div
      ref={containerRef}
      aria-label={`Mini map preview for ${cafeName}`}
      className="h-[172px] w-full bg-[#e9e3d8] dark:bg-[#251d17]"
    />
  );
}
