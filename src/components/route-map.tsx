"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  Marker,
} from "maplibre-gl";
import type { Feature, LineString } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";

import type { TravelMode } from "@/lib/routing";

const STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ??
  "https://tiles.openfreemap.org/styles/liberty";

const EMPTY_LINE: Feature<LineString> = {
  type: "Feature",
  properties: {},
  geometry: { type: "LineString", coordinates: [] },
};

interface RouteMapProps {
  cafe: { name: string; lat: number; lng: number };
  origin: { lat: number; lng: number } | null;
  geometry: [number, number][] | null;
  mode: TravelMode;
}

export default function RouteMap({
  cafe,
  origin,
  geometry,
  mode,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Keep in sync with the MapLibre worker copied by postinstall.
    maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: [121.068, 14.637],
      zoom: 13.2,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right",
    );
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      "bottom-right",
    );

    mapRef.current = map;

    map.on("load", () => {
      map.addSource("route", { type: "geojson", data: EMPTY_LINE });

      map.addLayer({
        id: "route-casing",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#ffffff",
          "line-width": 9,
          "line-opacity": 0.95,
        },
      });

      map.addLayer({
        id: "route-line",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#b45309",
          "line-width": 5,
        },
      });

      map.addLayer({
        id: "route-fallback",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#b45309",
          "line-width": 4,
          "line-dasharray": [1.5, 1.5],
          "line-opacity": 0.65,
        },
      });

      setMapReady(true);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapReady) return;
    const map = mapRef.current;
    if (!map) return;

    const destinationEl = document.createElement("div");
    destinationEl.className = "cafe-pin";
    destinationEl.textContent = "C";
    destinationEl.setAttribute("role", "img");
    destinationEl.setAttribute("aria-label", cafe.name);

    const destination = new maplibregl.Marker({
      element: destinationEl,
      anchor: "center",
    })
      .setLngLat([cafe.lng, cafe.lat])
      .addTo(map);

    let originMarker: Marker | null = null;

    if (origin) {
      const originEl = document.createElement("div");
      originEl.className = "user-location-dot";
      originEl.setAttribute("role", "img");
      originEl.setAttribute("aria-label", "Your location");

      originMarker = new maplibregl.Marker({
        element: originEl,
        anchor: "center",
      })
        .setLngLat([origin.lng, origin.lat])
        .addTo(map);
    }

    return () => {
      destination.remove();
      originMarker?.remove();
    };
  }, [mapReady, cafe.lat, cafe.lng, cafe.name, origin]);

  useEffect(() => {
    if (!mapReady) return;
    const map = mapRef.current;
    if (!map) return;

    const source = map.getSource("route") as GeoJSONSource | undefined;
    if (!source) return;

    const hasRoute = Boolean(geometry && geometry.length >= 2);
    const fallback: [number, number][] = origin
      ? [
          [origin.lng, origin.lat],
          [cafe.lng, cafe.lat],
        ]
      : [];
    const coordinates = hasRoute && geometry ? geometry : fallback;

    source.setData({
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates },
    });

    map.setLayoutProperty(
      "route-line",
      "visibility",
      hasRoute ? "visible" : "none",
    );
    map.setLayoutProperty(
      "route-casing",
      "visibility",
      hasRoute ? "visible" : "none",
    );
    map.setLayoutProperty(
      "route-fallback",
      "visibility",
      !hasRoute && fallback.length > 0 ? "visible" : "none",
    );

    const points: [number, number][] =
      coordinates.length > 0 ? coordinates : [[cafe.lng, cafe.lat]];

    if (points.length === 1) {
      map.easeTo({ center: points[0], zoom: 15, duration: 500 });
      return;
    }

    const bounds = points.reduce(
      (acc, point) => acc.extend(point),
      new maplibregl.LngLatBounds(points[0], points[0]),
    );

    map.fitBounds(bounds, {
      padding: 46,
      maxZoom: 15,
      duration: 500,
    });
  }, [mapReady, geometry, origin, cafe.lat, cafe.lng]);

  return (
    <div
      ref={containerRef}
      className="h-[260px] w-full bg-[#e9e3d8] sm:h-[320px]"
      role="region"
      aria-label={`${mode === "walking" ? "Walking" : "Driving"} route to ${cafe.name}`}
    />
  );
}
