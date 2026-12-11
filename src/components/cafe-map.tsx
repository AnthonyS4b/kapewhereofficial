"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMap, Marker, Popup } from "maplibre-gl";
import { LocateFixed, Scan, Search } from "lucide-react";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  distanceKm,
  formatDistance,
  getWorkScore,
  hasValidCoordinates,
} from "@/lib/cafes";
import { buildSuggestUrlFromNearby, type NearbyCafe } from "@/lib/nearby";
import type { Cafe } from "@/lib/types";

const STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ??
  "https://tiles.openfreemap.org/styles/liberty";

// Metro Manila / Cavite default center when no cafes or user coords exist yet.
const DEFAULT_CENTER: [number, number] = [121.024, 14.554];

interface CafeMapProps {
  cafes: Cafe[];
  nearbyCafes?: NearbyCafe[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  userLocation?: { lat: number; lng: number } | null;
  searchCenter?: { lat: number; lng: number } | null;
  onSearchArea?: (
    center: { lat: number; lng: number },
    viewportRadiusKm?: number,
  ) => void;
  onRequestDirections?: (id: string) => void;
  disableMobilePopup?: boolean;
  onMapClick?: () => void;
}

interface Pin {
  id: string;
  marker: Marker;
  el: HTMLButtonElement;
}

/**
 * Separates pins that share identical or near-identical coordinates (common inside
 * malls or tight commercial blocks) onto a subtle ~10m spiral so every cafe remains
 * individually visible and clickable without altering underlying routing coordinates.
 */
function computeDisplayPositions(
  items: ReadonlyArray<{ id: string; lat: number; lng: number }>,
): Map<string, [number, number]> {
  const buckets = new Map<string, Array<{ id: string; lat: number; lng: number }>>();

  for (const item of items) {
    const key = `${Math.round(item.lat * 20000)}:${Math.round(item.lng * 20000)}`;
    const group = buckets.get(key);
    if (group) group.push(item);
    else buckets.set(key, [item]);
  }

  const positions = new Map<string, [number, number]>();
  const GOLDEN_ANGLE = 2.399963229728653;

  for (const group of buckets.values()) {
    if (group.length === 1) {
      const only = group[0];
      positions.set(only.id, [only.lng, only.lat]);
      continue;
    }

    group.forEach((item, index) => {
      if (index === 0) {
        positions.set(item.id, [item.lng, item.lat]);
        return;
      }
      const angle = index * GOLDEN_ANGLE;
      const ringRadiusDeg = 0.000085 * Math.sqrt(index);
      const cosLat = Math.max(0.25, Math.cos((item.lat * Math.PI) / 180));
      const offsetLat = item.lat + Math.sin(angle) * ringRadiusDeg;
      const offsetLng = item.lng + (Math.cos(angle) * ringRadiusDeg) / cosLat;
      positions.set(item.id, [offsetLng, offsetLat]);
    });
  }

  return positions;
}

export default function CafeMap({
  cafes,
  nearbyCafes = [],
  selectedId,
  onSelect,
  userLocation = null,
  searchCenter = null,
  onSearchArea,
  onRequestDirections,
  disableMobilePopup = false,
  onMapClick,
}: CafeMapProps) {
  const validCafes = useMemo(
    () => cafes.filter((cafe) => hasValidCoordinates(cafe.lat, cafe.lng)),
    [cafes],
  );
  const validNearbyCafes = useMemo(
    () => nearbyCafes.filter((cafe) => hasValidCoordinates(cafe.lat, cafe.lng)),
    [nearbyCafes],
  );
  const validUserLocation = useMemo(
    () =>
      userLocation && hasValidCoordinates(userLocation.lat, userLocation.lng)
        ? userLocation
        : null,
    [userLocation],
  );
  const validSearchCenter = useMemo(
    () =>
      searchCenter && hasValidCoordinates(searchCenter.lat, searchCenter.lng)
        ? searchCenter
        : null,
    [searchCenter],
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Pin[]>([]);
  const nearbyMarkersRef = useRef<Pin[]>([]);
  const userMarkerRef = useRef<Marker | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const lastFitKeyRef = useRef("");
  const lastFittedZoomRef = useRef<number | null>(null);
  const selectedRef = useRef(selectedId);
  const onSelectRef = useRef(onSelect);
  const onRequestDirectionsRef = useRef(onRequestDirections);
  const onMapClickRef = useRef(onMapClick);
  const disableMobilePopupRef = useRef(disableMobilePopup);
  const pendingFitRef = useRef(false);
  const fitAllPinsRef = useRef<(includeDistant?: boolean) => void>(() => {});

  const searchKey = validSearchCenter
    ? `${validSearchCenter.lat.toFixed(4)},${validSearchCenter.lng.toFixed(4)}`
    : "none";
  const searchCenterRef = useRef(validSearchCenter);
  const searchKeyRef = useRef(searchKey);

  const [movedTarget, setMovedTarget] = useState<{
    key: string;
    lat: number;
    lng: number;
  } | null>(null);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onRequestDirectionsRef.current = onRequestDirections;
    onMapClickRef.current = onMapClick;
    disableMobilePopupRef.current = disableMobilePopup;
  }, [onSelect, onRequestDirections, onMapClick, disableMobilePopup]);

  useEffect(() => {
    searchCenterRef.current = validSearchCenter;
    searchKeyRef.current = searchKey;
  }, [validSearchCenter, searchKey]);

  useEffect(() => {
    selectedRef.current = selectedId;
    if (!selectedId) {
      popupRef.current?.remove();
      popupRef.current = null;
    }
    markersRef.current.forEach(({ id, el }) => {
      const active = id === selectedId;
      el.dataset.selected = String(active);
      el.style.zIndex = active ? "20" : "3";
    });
    nearbyMarkersRef.current.forEach(({ id, el }) => {
      const active = id === selectedId;
      el.dataset.selected = String(active);
      el.style.zIndex = active ? "20" : "1";
    });
  }, [selectedId]);

  const fitAllPins = useCallback(
    (includeDistant = false) => {
      const map = mapRef.current;
      const container = containerRef.current;
      if (!map) return;

      if (
        !container ||
        container.clientWidth === 0 ||
        container.clientHeight === 0
      ) {
        pendingFitRef.current = true;
        return;
      }
      pendingFitRef.current = false;

      const allPoints: [number, number][] = [
        ...validCafes.map((cafe) => [cafe.lng, cafe.lat] as [number, number]),
        ...validNearbyCafes.map(
          (cafe) => [cafe.lng, cafe.lat] as [number, number],
        ),
      ];

      // When an active search area is set and radius is "Any", keep automatic camera
      // framing focused on pins around that search area so distant cities never zoom
      // the map out to the entire country (manual "Fit all pins" still shows everything).
      let points = allPoints;
      if (!includeDistant && validSearchCenter && allPoints.length > 1) {
        const localPoints = allPoints.filter(
          ([lng, lat]) => distanceKm(validSearchCenter, { lat, lng }) <= 25,
        );
        if (localPoints.length > 0) {
          points = localPoints;
        }
      }

      const includeUser =
        validUserLocation &&
        (!validSearchCenter ||
          points.length === 0 ||
          distanceKm(validUserLocation, validSearchCenter) <= 1.2);

      if (includeUser && validUserLocation) {
        points = [...points, [validUserLocation.lng, validUserLocation.lat]];
      }

      if (points.length === 0) {
        if (validSearchCenter) {
          map.easeTo({
            center: [validSearchCenter.lng, validSearchCenter.lat],
            zoom: 13.5,
            duration: 450,
          });
          lastFittedZoomRef.current = 13.5;
        }
        return;
      }

      if (points.length === 1) {
        map.easeTo({ center: points[0], zoom: 14.5, duration: 450 });
        lastFittedZoomRef.current = 14.5;
        return;
      }

      const bounds = points.reduce(
        (acc, point) => acc.extend(point),
        new maplibregl.LngLatBounds(points[0], points[0]),
      );

      map.fitBounds(bounds, {
        padding: 44,
        maxZoom: 15,
        duration: 450,
      });
      map.once("moveend", () => {
        lastFittedZoomRef.current = map.getZoom();
      });
    },
    [validCafes, validNearbyCafes, validSearchCenter, validUserLocation],
  );

  useEffect(() => {
    fitAllPinsRef.current = fitAllPins;
  }, [fitAllPins]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Next's bundler can't resolve MapLibre's inline worker URL, so we serve
    // the worker from /public. Keep this file in sync with the installed
    // maplibre-gl version (see README).
    maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

    const focusOrigin = validSearchCenter ?? validUserLocation;
    const initialCenter: [number, number] = focusOrigin
      ? [focusOrigin.lng, focusOrigin.lat]
      : validCafes[0]
        ? [validCafes[0].lng, validCafes[0].lat]
        : validNearbyCafes[0]
          ? [validNearbyCafes[0].lng, validNearbyCafes[0].lat]
          : DEFAULT_CENTER;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: initialCenter,
      zoom: focusOrigin ? 13 : 11.5,
      dragRotate: false,
      touchPitch: false,
      pitchWithRotate: false,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right",
    );

    const onMoveEnd = (event: { originalEvent?: unknown }) => {
      if (!event.originalEvent) return;
      const center = map.getCenter();
      const currentSearch = searchCenterRef.current;
      const movedFarEnough =
        !currentSearch ||
        distanceKm(currentSearch, { lat: center.lat, lng: center.lng }) >= 0.35;
      const zoomedEnough =
        lastFittedZoomRef.current !== null &&
        Math.abs(map.getZoom() - lastFittedZoomRef.current) >= 1.2;

      if (movedFarEnough || zoomedEnough) {
        setMovedTarget({
          key: searchKeyRef.current,
          lat: center.lat,
          lng: center.lng,
        });
      } else {
        setMovedTarget(null);
      }
    };

    const onCanvasClick = () => {
      popupRef.current?.remove();
      popupRef.current = null;
      onMapClickRef.current?.();
    };

    map.on("moveend", onMoveEnd);
    map.on("click", onCanvasClick);

    mapRef.current = map;

    const observer =
      typeof ResizeObserver !== "undefined" && containerRef.current
        ? new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect;
            if (rect && rect.width > 0 && rect.height > 0) {
              map.resize();
              if (pendingFitRef.current) {
                pendingFitRef.current = false;
                fitAllPinsRef.current();
              }
            }
          })
        : null;
    if (observer && containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer?.disconnect();
      map.off("moveend", onMoveEnd);
      map.off("click", onCanvasClick);
      popupRef.current?.remove();
      popupRef.current = null;
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current = [];
      nearbyMarkersRef.current.forEach(({ marker }) => marker.remove());
      nearbyMarkersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      lastFitKeyRef.current = "";
    };
    // Initial map center is derived on mount; subsequent changes fit bounds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    popupRef.current?.remove();
    popupRef.current = null;
    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current = [];
    nearbyMarkersRef.current.forEach(({ marker }) => marker.remove());
    nearbyMarkersRef.current = [];

    const displayPositions = computeDisplayPositions([
      ...validCafes.map((cafe) => ({ id: cafe.id, lat: cafe.lat, lng: cafe.lng })),
      ...validNearbyCafes.map((cafe) => ({
        id: cafe.id,
        lat: cafe.lat,
        lng: cafe.lng,
      })),
    ]);

    validNearbyCafes.forEach((cafe) => {
      const displayLngLat =
        displayPositions.get(cafe.id) ?? ([cafe.lng, cafe.lat] as [number, number]);
      const el = document.createElement("button");
      el.type = "button";
      el.className = "nearby-cafe-pin";
      el.dataset.name = cafe.name;
      const isSelected = cafe.id === selectedRef.current;
      el.dataset.selected = String(isSelected);
      el.style.zIndex = isSelected ? "20" : "1";
      el.setAttribute("aria-label", `${cafe.name}, cafe on OpenStreetMap`);
      el.appendChild(createCoffeePinSvg());

      el.addEventListener("click", (event) => {
        event.stopPropagation();
        onSelectRef.current(cafe.id);

        const isCompact = !window.matchMedia("(min-width: 1024px)").matches;
        const showPopup = !disableMobilePopupRef.current || !isCompact;

        popupRef.current?.remove();
        popupRef.current = null;

        if (showPopup) {
          popupRef.current = new maplibregl.Popup({
            offset: 18,
            closeButton: false,
          })
            .setLngLat(displayLngLat)
            .setDOMContent(
              nearbyPopupContent(cafe, validUserLocation, () =>
                onRequestDirectionsRef.current?.(cafe.id),
              ),
            )
            .addTo(map);
        }

        map.easeTo({
          center: displayLngLat,
          zoom: Math.max(map.getZoom(), 14.5),
          padding: isCompact
            ? { top: 44, right: 20, bottom: 130, left: 20 }
            : { top: 20, right: 20, bottom: 20, left: 20 },
          duration: 450,
        });
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat(displayLngLat)
        .addTo(map);

      nearbyMarkersRef.current.push({ id: cafe.id, marker, el });
    });

    validCafes.forEach((cafe) => {
      const displayLngLat =
        displayPositions.get(cafe.id) ?? ([cafe.lng, cafe.lat] as [number, number]);
      const { score } = getWorkScore(cafe);
      const el = document.createElement("button");
      el.type = "button";
      el.className = "cafe-pin";
      el.dataset.name = cafe.name;
      const isSelected = cafe.id === selectedRef.current;
      el.dataset.selected = String(isSelected);
      el.style.zIndex = isSelected ? "20" : "3";
      el.setAttribute(
        "aria-label",
        `${cafe.name}, work score ${score.toFixed(1)} out of 5`,
      );
      el.textContent = score.toFixed(1);

      el.addEventListener("click", (event) => {
        event.stopPropagation();
        onSelectRef.current(cafe.id);

        const isCompact = !window.matchMedia("(min-width: 1024px)").matches;
        const showPopup = !disableMobilePopupRef.current || !isCompact;

        popupRef.current?.remove();
        popupRef.current = null;

        if (showPopup) {
          popupRef.current = new maplibregl.Popup({
            offset: 20,
            closeButton: false,
          })
            .setLngLat(displayLngLat)
            .setDOMContent(popupContent(cafe))
            .addTo(map);
        }

        map.easeTo({
          center: displayLngLat,
          zoom: Math.max(map.getZoom(), 14.2),
          padding: isCompact
            ? { top: 44, right: 20, bottom: 130, left: 20 }
            : { top: 20, right: 20, bottom: 20, left: 20 },
          duration: 450,
        });
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat(displayLngLat)
        .addTo(map);

      markersRef.current.push({ id: cafe.id, marker, el });
    });
  }, [validCafes, validNearbyCafes, validUserLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    userMarkerRef.current?.remove();
    userMarkerRef.current = null;

    if (!validUserLocation) return;

    const el = document.createElement("div");
    el.className = "user-location-dot";
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", "Your current location");

    userMarkerRef.current = new maplibregl.Marker({
      element: el,
      anchor: "center",
    })
      .setLngLat([validUserLocation.lng, validUserLocation.lat])
      .addTo(map);

    return () => {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
    };
  }, [validUserLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cafeKey = validCafes
      .map((cafe) => `${cafe.id}:${cafe.lat}:${cafe.lng}`)
      .join("|");
    const nearbyKey = validNearbyCafes
      .map((cafe) => `${cafe.id}:${cafe.lat}:${cafe.lng}`)
      .join("|");
    const locationKey = validUserLocation
      ? `${validUserLocation.lat.toFixed(5)},${validUserLocation.lng.toFixed(5)}`
      : "none";
    const fitKey = `${locationKey}|${searchKey}|${cafeKey}|${nearbyKey}`;

    if (lastFitKeyRef.current === fitKey) return;
    lastFitKeyRef.current = fitKey;

    fitAllPins();
  }, [validCafes, validNearbyCafes, validUserLocation, searchKey, fitAllPins]);

  const showSearchArea = Boolean(
    onSearchArea && movedTarget && movedTarget.key === searchKey,
  );
  const hasPins =
    validCafes.length + validNearbyCafes.length > 0 || Boolean(validUserLocation);

  return (
    <div className="relative h-full w-full min-w-0 overflow-hidden bg-[#e9e3d8]">
      <div
        ref={containerRef}
        className="h-full w-full min-w-0"
        role="region"
        aria-label="Map of cafes"
      />

      {showSearchArea && movedTarget && onSearchArea ? (
        <button
          type="button"
          onClick={() => {
            const map = mapRef.current;
            const currentCenter = map ? map.getCenter() : null;
            const next = currentCenter
              ? { lat: currentCenter.lat, lng: currentCenter.lng }
              : { lat: movedTarget.lat, lng: movedTarget.lng };

            let viewportRadiusKm: number | undefined;
            if (map) {
              const bounds = map.getBounds();
              const ne = bounds.getNorthEast();
              const halfDiagonalKm = distanceKm(next, {
                lat: ne.lat,
                lng: ne.lng,
              });
              if (Number.isFinite(halfDiagonalKm) && halfDiagonalKm > 0) {
                viewportRadiusKm = Math.max(
                  1,
                  Math.min(15, Math.ceil(halfDiagonalKm)),
                );
              }
              lastFittedZoomRef.current = map.getZoom();
            }

            setMovedTarget(null);
            onSearchArea(next, viewportRadiusKm);
          }}
          className="absolute left-1/2 top-3 z-10 inline-flex h-9 max-w-[calc(100%-6.5rem)] -translate-x-1/2 items-center gap-1.5 truncate rounded-full border border-espresso/15 bg-white/95 px-3.5 text-xs font-semibold text-espresso shadow-md backdrop-blur-sm transition hover:bg-white"
        >
          <Search className="size-3.5 shrink-0 text-caramel" />
          <span className="truncate">Search this area</span>
        </button>
      ) : (
        !hasPins &&
        !validSearchCenter && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-10 inline-flex h-8 max-w-[calc(100%-6.5rem)] -translate-x-1/2 items-center gap-1.5 truncate whitespace-nowrap rounded-full border border-espresso/10 bg-white/90 px-3 text-[11px] font-medium text-espresso/75 shadow-sm backdrop-blur-sm">
            Drag map to explore any area
          </div>
        )
      )}

      {(hasPins || validUserLocation) && (
        <div className="absolute right-[10px] top-[76px] z-10 flex flex-col gap-1.5">
          {hasPins && (
            <button
              type="button"
              onClick={() => fitAllPins(true)}
              aria-label="Fit all pins on map"
              title="Fit all pins"
              className="grid size-9 place-items-center rounded-[10px] border border-espresso/10 bg-white text-espresso shadow-[0_4px_12px_rgba(35,26,18,0.12)] transition hover:bg-stone-50 sm:size-[29px]"
            >
              <Scan className="size-4 sm:size-3.5" />
            </button>
          )}
          {validUserLocation && (
            <button
              type="button"
              onClick={() =>
                mapRef.current?.easeTo({
                  center: [validUserLocation.lng, validUserLocation.lat],
                  zoom: 15.5,
                  duration: 450,
                })
              }
              aria-label="Center map on my location"
              title="Center on me"
              className="grid size-9 place-items-center rounded-[10px] border border-espresso/10 bg-white text-blue-600 shadow-[0_4px_12px_rgba(35,26,18,0.12)] transition hover:bg-stone-50 sm:size-[29px]"
            >
              <LocateFixed className="size-4 sm:size-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function popupContent(cafe: Cafe): HTMLElement {
  const isDark = document.documentElement.classList.contains("dark");
  const { score } = getWorkScore(cafe);
  const wrapper = document.createElement("div");
  wrapper.style.minWidth = "180px";

  const name = document.createElement("p");
  name.style.margin = "0";
  name.style.fontSize = "14px";
  name.style.fontWeight = "700";
  name.style.color = isDark ? "#f5efe6" : "#231a12";
  name.textContent = cafe.name;

  const meta = document.createElement("p");
  meta.style.margin = "3px 0 0";
  meta.style.fontSize = "11px";
  meta.style.color = isDark ? "#b8a998" : "#786a5c";
  meta.textContent = `${cafe.neighborhood} · Work ${score.toFixed(1)}/5`;

  const link = document.createElement("a");
  link.href = `/cafes/${cafe.slug}`;
  link.style.display = "inline-flex";
  link.style.alignItems = "center";
  link.style.minHeight = "34px";
  link.style.marginTop = "6px";
  link.style.fontSize = "12px";
  link.style.fontWeight = "700";
  link.style.color = isDark ? "#fbbf24" : "#b45309";
  link.style.touchAction = "manipulation";
  link.textContent = "View cafe →";

  wrapper.append(name, meta, link);
  return wrapper;
}

function nearbyPopupContent(
  cafe: NearbyCafe,
  userLocation: { lat: number; lng: number } | null,
  onDirections?: () => void,
): HTMLElement {
  const isDark = document.documentElement.classList.contains("dark");
  const wrapper = document.createElement("div");
  wrapper.style.minWidth = "190px";
  wrapper.style.maxWidth = "240px";

  const badge = document.createElement("p");
  badge.style.margin = "0 0 4px";
  badge.style.fontSize = "10px";
  badge.style.fontWeight = "700";
  badge.style.textTransform = "uppercase";
  badge.style.letterSpacing = "0.06em";
  badge.style.color = isDark ? "#b8a998" : "#786a5c";
  const distText = userLocation
    ? ` · ${formatDistance(distanceKm(userLocation, cafe))}`
    : "";
  badge.textContent = `OpenStreetMap${distText}`;

  const name = document.createElement("p");
  name.style.margin = "0";
  name.style.fontSize = "14px";
  name.style.fontWeight = "700";
  name.style.color = isDark ? "#f5efe6" : "#231a12";
  name.textContent = cafe.name;

  const address = document.createElement("p");
  address.style.margin = "3px 0 0";
  address.style.fontSize = "11px";
  address.style.color = isDark ? "#b8a998" : "#786a5c";
  address.textContent = cafe.address;

  wrapper.append(badge, name, address);

  if (cafe.openingHours) {
    const hours = document.createElement("p");
    hours.style.margin = "3px 0 0";
    hours.style.fontSize = "11px";
    hours.style.color = isDark ? "#b8a998" : "#786a5c";
    hours.textContent = `Hours: ${cafe.openingHours}`;
    wrapper.append(hours);
  }

  const actions = document.createElement("div");
  actions.style.display = "flex";
  actions.style.flexWrap = "wrap";
  actions.style.alignItems = "center";
  actions.style.gap = "10px";
  actions.style.marginTop = "8px";

  const directionsBtn = document.createElement("button");
  directionsBtn.type = "button";
  directionsBtn.style.display = "inline-flex";
  directionsBtn.style.alignItems = "center";
  directionsBtn.style.minHeight = "34px";
  directionsBtn.style.padding = "6px 11px";
  directionsBtn.style.borderRadius = "8px";
  directionsBtn.style.border = "none";
  directionsBtn.style.background = isDark ? "#fbbf24" : "#231a12";
  directionsBtn.style.color = isDark ? "#14100d" : "#faf7f2";
  directionsBtn.style.fontSize = "11px";
  directionsBtn.style.fontWeight = "700";
  directionsBtn.style.cursor = "pointer";
  directionsBtn.style.touchAction = "manipulation";
  directionsBtn.textContent = "Directions & info";
  directionsBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (onDirections) {
      onDirections();
    }
    window.requestAnimationFrame(() => {
      document
        .getElementById("nearby-cafe-detail")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  const link = document.createElement("a");
  link.href = buildSuggestUrlFromNearby(cafe);
  link.style.display = "inline-flex";
  link.style.alignItems = "center";
  link.style.minHeight = "34px";
  link.style.fontSize = "11px";
  link.style.fontWeight = "700";
  link.style.color = isDark ? "#fbbf24" : "#b45309";
  link.style.touchAction = "manipulation";
  link.textContent = "Add cafe details →";

  actions.append(directionsBtn, link);
  wrapper.append(actions);
  return wrapper;
}

function createCoffeePinSvg(): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "13");
  svg.setAttribute("height", "13");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.3");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const paths = [
    "M17 8h1a4 4 0 1 1 0 8h-1",
    "M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z",
    "M6 2v2",
    "M10 2v2",
  ];
  for (const d of paths) {
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}
