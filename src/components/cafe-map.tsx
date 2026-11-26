"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { getWorkScore } from "@/lib/cafes";
import type { Cafe } from "@/lib/types";

const STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ??
  "https://tiles.openfreemap.org/styles/liberty";

interface CafeMapProps {
  cafes: Cafe[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  userLocation?: { lat: number; lng: number } | null;
}

interface Pin {
  id: string;
  marker: Marker;
  el: HTMLButtonElement;
}

export default function CafeMap({
  cafes,
  selectedId,
  onSelect,
  userLocation = null,
}: CafeMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Pin[]>([]);
  const userMarkerRef = useRef<Marker | null>(null);
  const lastFitKeyRef = useRef("");
  const selectedRef = useRef(selectedId);

  useEffect(() => {
    selectedRef.current = selectedId;
    markersRef.current.forEach(({ id, el }) => {
      el.dataset.selected = String(id === selectedId);
    });
  }, [selectedId]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Next's bundler can't resolve MapLibre's inline worker URL, so we serve
    // the worker from /public. Keep this file in sync with the installed
    // maplibre-gl version (see README).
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

    return () => {
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      lastFitKeyRef.current = "";
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const addMarkers = () => {
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current = [];

      cafes.forEach((cafe) => {
        const { score } = getWorkScore(cafe);
        const el = document.createElement("button");
        el.type = "button";
        el.className = "cafe-pin";
        el.dataset.selected = String(cafe.id === selectedRef.current);
        el.setAttribute(
          "aria-label",
          `${cafe.name}, work score ${score.toFixed(1)} out of 5`,
        );
        el.textContent = score.toFixed(1);

        el.addEventListener("click", (event) => {
          event.stopPropagation();
          onSelect(cafe.id);

          new maplibregl.Popup({ offset: 20, closeButton: false })
            .setLngLat([cafe.lng, cafe.lat])
            .setDOMContent(popupContent(cafe))
            .addTo(map);

          map.easeTo({
            center: [cafe.lng, cafe.lat],
            zoom: Math.max(map.getZoom(), 14.2),
            duration: 450,
          });
        });

        const marker = new maplibregl.Marker({ element: el, anchor: "center" })
          .setLngLat([cafe.lng, cafe.lat])
          .addTo(map);

        markersRef.current.push({ id: cafe.id, marker, el });
      });
    };

    if (map.loaded()) {
      addMarkers();
      return;
    }

    map.once("load", addMarkers);
    return () => {
      map.off("load", addMarkers);
    };
  }, [cafes, onSelect]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    userMarkerRef.current?.remove();
    userMarkerRef.current = null;

    if (!userLocation) return;

    const el = document.createElement("div");
    el.className = "user-location-dot";
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", "Your current location");

    userMarkerRef.current = new maplibregl.Marker({
      element: el,
      anchor: "center",
    })
      .setLngLat([userLocation.lng, userLocation.lat])
      .addTo(map);

    return () => {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
    };
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cafeKey = cafes
      .map((cafe) => `${cafe.id}:${cafe.lat}:${cafe.lng}`)
      .join("|");
    const locationKey = userLocation
      ? `${userLocation.lat.toFixed(5)},${userLocation.lng.toFixed(5)}`
      : "none";
    const fitKey = `${locationKey}|${cafeKey}`;

    if (lastFitKeyRef.current === fitKey) return;
    lastFitKeyRef.current = fitKey;

    const run = () => {
      const points: [number, number][] = cafes.map((cafe) => [
        cafe.lng,
        cafe.lat,
      ]);

      if (userLocation) points.push([userLocation.lng, userLocation.lat]);

      if (points.length === 0) return;

      if (points.length === 1) {
        map.easeTo({ center: points[0], zoom: 14.5, duration: 600 });
        return;
      }

      const bounds = points.reduce(
        (acc, point) => acc.extend(point),
        new maplibregl.LngLatBounds(points[0], points[0]),
      );

      map.fitBounds(bounds, {
        padding: 44,
        maxZoom: 14.5,
        duration: 600,
      });
    };

    if (map.isStyleLoaded()) {
      run();
      return;
    }

    map.once("load", run);
    return () => {
      map.off("load", run);
    };
  }, [cafes, userLocation]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full bg-[#e9e3d8]"
      role="region"
      aria-label="Map of cafes"
    />
  );
}

function popupContent(cafe: Cafe): HTMLElement {
  const { score } = getWorkScore(cafe);
  const wrapper = document.createElement("div");
  wrapper.style.minWidth = "180px";

  const name = document.createElement("p");
  name.style.margin = "0";
  name.style.fontSize = "14px";
  name.style.fontWeight = "700";
  name.style.color = "#231a12";
  name.textContent = cafe.name;

  const meta = document.createElement("p");
  meta.style.margin = "3px 0 0";
  meta.style.fontSize = "11px";
  meta.style.color = "#786a5c";
  meta.textContent = `${cafe.neighborhood} · Work ${score.toFixed(1)}/5`;

  const link = document.createElement("a");
  link.href = `/cafes/${cafe.slug}`;
  link.style.display = "inline-block";
  link.style.marginTop = "8px";
  link.style.fontSize = "11px";
  link.style.fontWeight = "700";
  link.style.color = "#b45309";
  link.textContent = "View cafe →";

  wrapper.append(name, meta, link);
  return wrapper;
}
