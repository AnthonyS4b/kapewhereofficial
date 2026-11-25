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
}

interface Pin {
  id: string;
  marker: Marker;
  el: HTMLButtonElement;
}

export default function CafeMap({ cafes, selectedId, onSelect }: CafeMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Pin[]>([]);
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
      map.remove();
      mapRef.current = null;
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
