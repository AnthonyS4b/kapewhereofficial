"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  Marker,
} from "maplibre-gl";
import type { Feature, LineString } from "geojson";
import {
  ChevronLeft,
  ChevronRight,
  LocateFixed,
  MapPin,
  Maximize2,
  Minimize2,
  Route,
  X,
} from "lucide-react";
import "maplibre-gl/dist/maplibre-gl.css";

import { formatDistance } from "@/lib/cafes";
import type { RouteStep, TravelMode } from "@/lib/routing";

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
  steps?: RouteStep[];
  activeStepIndex?: number | null;
  onSelectStep?: (index: number | null) => void;
  className?: string;
}

export default function RouteMap({
  cafe,
  origin,
  geometry,
  mode,
  steps = [],
  activeStepIndex = null,
  onSelectStep,
  className = "h-[260px] sm:h-[320px]",
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const stepMarkerRef = useRef<Marker | null>(null);
  const [styleReady, setStyleReady] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const activeStep =
    activeStepIndex !== null ? (steps[activeStepIndex] ?? null) : null;

  const fitFullRoute = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const hasRoute = Boolean(geometry && geometry.length >= 2);
    const fallback: [number, number][] = origin
      ? [
          [origin.lng, origin.lat],
          [cafe.lng, cafe.lat],
        ]
      : [];
    const points: [number, number][] =
      hasRoute && geometry
        ? geometry
        : fallback.length > 0
          ? fallback
          : [[cafe.lng, cafe.lat]];

    if (points.length === 1) {
      map.easeTo({ center: points[0], zoom: 15, duration: 400 });
      return;
    }

    const bounds = points.reduce(
      (acc, point) => acc.extend(point),
      new maplibregl.LngLatBounds(points[0], points[0]),
    );

    map.fitBounds(bounds, {
      padding: activeStep ? { top: 56, right: 46, bottom: 92, left: 46 } : 46,
      maxZoom: 15.5,
      duration: 400,
    });
  }, [activeStep, cafe.lat, cafe.lng, geometry, origin]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Keep in sync with the MapLibre worker copied by postinstall.
    maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

    const initialCenter: [number, number] = origin
      ? [(origin.lng + cafe.lng) / 2, (origin.lat + cafe.lat) / 2]
      : [cafe.lng, cafe.lat];

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: initialCenter,
      zoom: 14,
      dragRotate: false,
      touchPitch: false,
      pitchWithRotate: false,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right",
    );

    mapRef.current = map;

    const addRouteLayers = () => {
      if (map.getSource("route")) {
        setStyleReady(true);
        return;
      }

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

      setStyleReady(true);
    };

    if (map.isStyleLoaded()) {
      addRouteLayers();
    } else {
      map.once("style.load", addRouteLayers);
    }

    return () => {
      map.off("style.load", addRouteLayers);
      stepMarkerRef.current?.remove();
      stepMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Initial map center uses the starting cafe/origin; subsequent updates use fitBounds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const destinationEl = document.createElement("div");
    destinationEl.className = "cafe-pin";
    destinationEl.textContent = "C";
    destinationEl.title = cafe.name;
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
  }, [cafe.lat, cafe.lng, cafe.name, origin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const hasRoute = Boolean(geometry && geometry.length >= 2);
    const fallback: [number, number][] = origin
      ? [
          [origin.lng, origin.lat],
          [cafe.lng, cafe.lat],
        ]
      : [];
    const coordinates = hasRoute && geometry ? geometry : fallback;

    if (styleReady) {
      const source = map.getSource("route") as GeoJSONSource | undefined;
      if (source) {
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
      }
    }

    const points: [number, number][] =
      coordinates.length > 0 ? coordinates : [[cafe.lng, cafe.lat]];

    if (points.length === 1) {
      map.easeTo({ center: points[0], zoom: 15, duration: 400 });
      return;
    }

    const bounds = points.reduce(
      (acc, point) => acc.extend(point),
      new maplibregl.LngLatBounds(points[0], points[0]),
    );

    map.fitBounds(bounds, {
      padding: 46,
      maxZoom: 15.5,
      duration: 400,
    });
  }, [styleReady, geometry, origin, cafe.lat, cafe.lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    stepMarkerRef.current?.remove();
    stepMarkerRef.current = null;

    if (activeStepIndex === null || !activeStep?.location) return;

    const el = document.createElement("div");
    el.className = "step-pin";
    el.textContent = String(activeStepIndex + 1);
    el.setAttribute("aria-label", `Step ${activeStepIndex + 1}`);

    stepMarkerRef.current = new maplibregl.Marker({
      element: el,
      anchor: "center",
    })
      .setLngLat(activeStep.location)
      .addTo(map);

    map.easeTo({
      center: activeStep.location,
      zoom: Math.max(map.getZoom(), 16.5),
      duration: 450,
    });

    return () => {
      stepMarkerRef.current?.remove();
      stepMarkerRef.current = null;
    };
  }, [activeStep, activeStepIndex]);

  useEffect(() => {
    if (!isExpanded) {
      window.requestAnimationFrame(() => mapRef.current?.resize());
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.requestAnimationFrame(() => mapRef.current?.resize());

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setIsExpanded(false);
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [isExpanded]);

  function focusStart() {
    if (!origin) return;
    onSelectStep?.(null);
    mapRef.current?.easeTo({
      center: [origin.lng, origin.lat],
      zoom: 17,
      duration: 450,
    });
  }

  function focusCafe() {
    onSelectStep?.(null);
    mapRef.current?.easeTo({
      center: [cafe.lng, cafe.lat],
      zoom: 17,
      duration: 450,
    });
  }

  function handleFullRoute() {
    onSelectStep?.(null);
    fitFullRoute();
  }

  return (
    <div
      className={
        isExpanded
          ? "fixed inset-0 z-[70] bg-[#e9e3d8]"
          : `relative w-full bg-[#e9e3d8] ${className}`
      }
    >
      <div
        ref={containerRef}
        className="h-full w-full"
        role="region"
        aria-label={`${mode === "walking" ? "Walking" : "Driving"} route to ${cafe.name}`}
      />

      <div
        className={`pointer-events-none absolute left-2.5 right-14 z-10 flex flex-wrap items-center gap-1.5 ${
          isExpanded ? "top-[calc(0.625rem+env(safe-area-inset-top,0px))]" : "top-2.5"
        }`}
      >
        <button
          type="button"
          onClick={handleFullRoute}
          className="pointer-events-auto inline-flex h-9 items-center gap-1 rounded-lg border border-espresso/15 bg-white/92 px-2.5 text-[11px] font-semibold text-espresso shadow-sm backdrop-blur-sm transition hover:bg-white sm:h-8"
        >
          <Route className="size-3.5 text-caramel" />
          Full route
        </button>
        {origin && (
          <button
            type="button"
            onClick={focusStart}
            className="pointer-events-auto inline-flex h-9 items-center gap-1 rounded-lg border border-espresso/15 bg-white/92 px-2.5 text-[11px] font-semibold text-espresso shadow-sm backdrop-blur-sm transition hover:bg-white sm:h-8"
          >
            <LocateFixed className="size-3.5 text-blue-600" />
            Start
          </button>
        )}
        <button
          type="button"
          onClick={focusCafe}
          className="pointer-events-auto inline-flex h-9 items-center gap-1 rounded-lg border border-espresso/15 bg-white/92 px-2.5 text-[11px] font-semibold text-espresso shadow-sm backdrop-blur-sm transition hover:bg-white sm:h-8"
        >
          <MapPin className="size-3.5 text-caramel" />
          Cafe
        </button>
      </div>

      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-label={isExpanded ? "Exit fullscreen map" : "Expand map fullscreen"}
        aria-pressed={isExpanded}
        title={isExpanded ? "Exit fullscreen" : "Expand map"}
        className="absolute right-[10px] top-[76px] z-10 grid size-9 place-items-center rounded-[10px] border border-espresso/10 bg-white text-espresso shadow-[0_4px_12px_rgba(35,26,18,0.12)] transition hover:bg-stone-50 sm:size-[29px]"
      >
        {isExpanded ? (
          <Minimize2 className="size-4 sm:size-3.5" />
        ) : (
          <Maximize2 className="size-4 sm:size-3.5" />
        )}
      </button>

      {activeStep && activeStepIndex !== null && onSelectStep ? (
        <div
          className={`pointer-events-auto absolute inset-x-2.5 z-10 flex items-center gap-2 rounded-xl border border-espresso/15 bg-white/95 px-3 py-2 shadow-lg backdrop-blur-sm sm:inset-x-3 ${
            isExpanded
              ? "bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))]"
              : "bottom-2.5 sm:bottom-3"
          }`}
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-caramel font-mono text-[11px] font-bold text-cream">
            {activeStepIndex + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-espresso">
              {activeStep.instruction}
            </p>
            <p className="font-mono text-[10px] text-espresso/60">
              Step {activeStepIndex + 1} of {steps.length}
              {activeStep.distanceMeters > 0
                ? ` · ${formatDistance(activeStep.distanceMeters / 1000)}`
                : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={activeStepIndex <= 0}
              onClick={() => onSelectStep(activeStepIndex - 1)}
              aria-label="Previous route step"
              className="grid size-9 place-items-center rounded-lg border border-espresso/15 text-espresso transition hover:bg-stone-100 disabled:opacity-35 sm:size-7"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              disabled={activeStepIndex >= steps.length - 1}
              onClick={() => onSelectStep(activeStepIndex + 1)}
              aria-label="Next route step"
              className="grid size-9 place-items-center rounded-lg border border-espresso/15 text-espresso transition hover:bg-stone-100 disabled:opacity-35 sm:size-7"
            >
              <ChevronRight className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectStep(null);
                fitFullRoute();
              }}
              aria-label="Close turn preview"
              className="grid size-9 place-items-center rounded-lg text-espresso/55 transition hover:bg-stone-100 hover:text-espresso sm:size-7"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      ) : (
        isExpanded &&
        steps.length > 0 &&
        onSelectStep && (
          <button
            type="button"
            onClick={() => onSelectStep(0)}
            className="absolute bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] left-1/2 z-10 inline-flex h-10 -translate-x-1/2 items-center gap-1.5 rounded-full border border-espresso/15 bg-white/95 px-4 text-xs font-semibold text-espresso shadow-lg backdrop-blur-sm transition hover:bg-white sm:h-9"
          >
            Preview {steps.length} turn steps
            <ChevronRight className="size-3.5 text-caramel" />
          </button>
        )
      )}
    </div>
  );
}
