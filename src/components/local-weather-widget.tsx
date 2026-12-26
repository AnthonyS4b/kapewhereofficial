"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSun,
  Droplets,
  LocateFixed,
  Moon,
  RefreshCw,
  Sun,
  Thermometer,
  Umbrella,
  Wind,
} from "lucide-react";
import {
  fetchWeather,
  type WeatherIconKind,
  type WeatherSnapshot,
} from "@/lib/weather";

interface LatLng {
  lat: number;
  lng: number;
}

interface LocalWeatherWidgetProps {
  variant: "hero" | "explorer";
  coords?: LatLng | null;
  areaCenter?: LatLng | null;
  areaLabel?: string | null;
  onRequestLocation?: () => void;
  className?: string;
}

function WeatherIcon({
  kind,
  className = "size-4",
}: {
  kind: WeatherIconKind;
  className?: string;
}) {
  switch (kind) {
    case "sun":
      return <Sun className={className} aria-hidden="true" />;
    case "moon":
      return <Moon className={className} aria-hidden="true" />;
    case "partly-cloudy":
      return <CloudSun className={className} aria-hidden="true" />;
    case "partly-cloudy-night":
      return <CloudMoon className={className} aria-hidden="true" />;
    case "fog":
      return <CloudFog className={className} aria-hidden="true" />;
    case "drizzle":
      return <CloudDrizzle className={className} aria-hidden="true" />;
    case "rain":
      return <CloudRain className={className} aria-hidden="true" />;
    case "storm":
      return <CloudLightning className={className} aria-hidden="true" />;
    case "cloud":
    default:
      return <Cloud className={className} aria-hidden="true" />;
  }
}

function iconTintClass(kind: WeatherIconKind): string {
  switch (kind) {
    case "sun":
      return "text-amber-600 dark:text-amber-400";
    case "partly-cloudy":
      return "text-amber-600 dark:text-amber-300";
    case "moon":
    case "partly-cloudy-night":
      return "text-indigo-500 dark:text-indigo-300";
    case "drizzle":
    case "rain":
      return "text-sky-600 dark:text-sky-400";
    case "storm":
      return "text-rose-600 dark:text-rose-400";
    case "fog":
    case "cloud":
    default:
      return "text-espresso/60 dark:text-[#b8a998]";
  }
}

function formatUpdatedTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Just now";
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

export function LocalWeatherWidget({
  variant,
  coords = null,
  areaCenter = null,
  areaLabel = null,
  onRequestLocation,
  className = "",
}: LocalWeatherWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [heroCoords, setHeroCoords] = useState<LatLng | null>(null);
  const [permissionState, setPermissionState] = useState<
    "unknown" | "granted" | "prompt" | "denied"
  >("unknown");
  const [locating, setLocating] = useState(false);
  const [weatherState, setWeatherState] = useState<{
    key: string;
    data: WeatherSnapshot | null;
    error: string | null;
  }>({ key: "", data: null, error: null });
  const [isFetching, setIsFetching] = useState(false);
  const [open, setOpen] = useState(false);

  const activeCoords =
    variant === "explorer" ? (coords ?? areaCenter) : heroCoords;
  const isCurrentLocation =
    variant === "explorer" ? Boolean(coords) : Boolean(heroCoords);
  const locationLabel =
    variant === "explorer"
      ? coords
        ? "Near you"
        : areaLabel || "Selected area"
      : "Near you";

  const coordsKey = activeCoords
    ? `${Math.round(activeCoords.lat * 100) / 100},${Math.round(activeCoords.lng * 100) / 100}`
    : "";

  const loadWeather = useCallback(async (target: LatLng, forceKey: string) => {
    setIsFetching(true);
    try {
      const snapshot = await fetchWeather(target.lat, target.lng);
      setWeatherState({ key: forceKey, data: snapshot, error: null });
    } catch (err) {
      setWeatherState({
        key: forceKey,
        data: null,
        error:
          err instanceof Error
            ? err.message
            : "Weather is temporarily unavailable.",
      });
    } finally {
      setIsFetching(false);
    }
  }, []);

  const requestHeroGps = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setPermissionState("denied");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setPermissionState("granted");
        setHeroCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      (geoErr) => {
        setLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setPermissionState("denied");
        } else {
          setWeatherState({
            key: "",
            data: null,
            error: "Couldn't read your location. Try again.",
          });
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60_000 },
    );
  }, []);

  // On the landing page, never pop an uninvited permission prompt. Silently
  // fetch weather only when the visitor already granted geolocation earlier.
  useEffect(() => {
    if (variant !== "hero") return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return;
    }

    let cancelled = false;
    if ("permissions" in navigator && typeof navigator.permissions.query === "function") {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((status) => {
          if (cancelled) return;
          setPermissionState(status.state);
          if (status.state === "granted") {
            navigator.geolocation.getCurrentPosition(
              (position) => {
                if (cancelled) return;
                setHeroCoords({
                  lat: position.coords.latitude,
                  lng: position.coords.longitude,
                });
              },
              () => {
                // Silent auto-check failed; leave button available.
              },
              {
                enableHighAccuracy: false,
                timeout: 8000,
                maximumAge: 5 * 60_000,
              },
            );
          }
        })
        .catch(() => {
          if (!cancelled) setPermissionState("prompt");
        });
    }

    return () => {
      cancelled = true;
    };
  }, [variant]);

  // Fetch weather whenever the active coordinate cell changes.
  useEffect(() => {
    if (!activeCoords || !coordsKey) return;
    const controller = new AbortController();
    let active = true;

    fetchWeather(activeCoords.lat, activeCoords.lng, controller.signal)
      .then((snapshot) => {
        if (!active) return;
        setWeatherState({ key: coordsKey, data: snapshot, error: null });
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        setWeatherState({
          key: coordsKey,
          data: null,
          error:
            err instanceof Error
              ? err.message
              : "Weather is temporarily unavailable.",
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [activeCoords, coordsKey]);

  // Close popover on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const currentWeather =
    weatherState.key === coordsKey ? weatherState.data : null;
  const currentError =
    weatherState.key === coordsKey ? weatherState.error : null;
  const loading =
    locating || (Boolean(coordsKey) && !currentWeather && !currentError);

  function handleTriggerClick() {
    if (!activeCoords) {
      if (variant === "explorer" && onRequestLocation) {
        onRequestLocation();
      } else {
        requestHeroGps();
      }
      return;
    }
    setOpen((prev) => !prev);
  }

  function handleRefresh() {
    if (!activeCoords || !coordsKey) return;
    try {
      window.sessionStorage.removeItem(`kapewhere:weather:${coordsKey}`);
    } catch {
      // Ignore.
    }
    void loadWeather(activeCoords, coordsKey);
  }

  const triggerBase =
    variant === "explorer"
      ? "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-espresso/16 bg-white px-3 text-xs font-semibold text-espresso transition hover:border-espresso/30 active:scale-[0.98] dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/28 touch-manipulation"
      : "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-espresso/15 bg-white/85 px-3 text-xs font-medium text-espresso/85 shadow-[0_1px_0_rgba(35,26,18,0.04)] transition hover:border-caramel/45 hover:bg-white active:scale-[0.98] dark:border-white/14 dark:bg-[#1c1612]/90 dark:text-[#f5efe6] dark:hover:border-amber-400/45 touch-manipulation";

  if (variant === "hero" && permissionState === "denied" && !activeCoords) {
    return (
      <div className={`inline-flex items-center gap-1.5 text-xs text-espresso/55 dark:text-[#b8a998] ${className}`}>
        <Cloud className="size-3.5 shrink-0" aria-hidden="true" />
        <span>Enable location for local weather</span>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={handleTriggerClick}
        aria-expanded={activeCoords ? open : undefined}
        aria-haspopup={activeCoords ? "dialog" : undefined}
        className={triggerBase}
      >
        {loading ? (
          <>
            <LocateFixed
              className="size-3.5 shrink-0 animate-pulse text-caramel dark:text-amber-400"
              aria-hidden="true"
            />
            <span>{locating ? "Finding location…" : "Loading weather…"}</span>
          </>
        ) : currentWeather ? (
          <>
            <WeatherIcon
              kind={currentWeather.icon}
              className={`size-3.5 shrink-0 ${iconTintClass(currentWeather.icon)}`}
            />
            <span className="font-mono font-semibold text-espresso dark:text-[#f5efe6]">
              {currentWeather.temperatureC}°C
            </span>
            <span className="text-espresso/70 dark:text-[#b8a998]">
              {currentWeather.condition}
            </span>
            {currentWeather.precipitationProbPct !== null &&
              currentWeather.precipitationProbPct >= 30 && (
                <span className="hidden items-center gap-0.5 text-sky-700 dark:text-sky-400 sm:inline-flex">
                  <Umbrella className="size-3" aria-hidden="true" />
                  {currentWeather.precipitationProbPct}%
                </span>
              )}
            {variant === "hero" && (
              <span className="hidden text-espresso/50 dark:text-[#b8a998]/80 md:inline">
                · {locationLabel}
              </span>
            )}
          </>
        ) : currentError && activeCoords ? (
          <>
            <Cloud
              className="size-3.5 shrink-0 text-espresso/50 dark:text-[#b8a998]"
              aria-hidden="true"
            />
            <span>Weather unavailable</span>
          </>
        ) : (
          <>
            <CloudSun
              className="size-3.5 shrink-0 text-caramel dark:text-amber-400"
              aria-hidden="true"
            />
            <span>
              {variant === "explorer" ? "Local weather" : "Check local weather"}
            </span>
          </>
        )}
      </button>

      {open && activeCoords && (
        <div
          role="dialog"
          aria-label="Local weather condition"
          className={`kw-sheet-enter absolute z-50 mt-2 w-72 rounded-2xl border border-espresso/14 bg-white p-4 text-left shadow-[0_20px_50px_-24px_rgba(35,26,18,0.45)] dark:border-white/15 dark:bg-[#1c1612] dark:shadow-2xl ${
            variant === "explorer" ? "left-0 top-full sm:left-auto sm:right-0" : "left-0 top-full"
          }`}
        >
          {currentWeather ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f4efe6] dark:bg-[#251d17]">
                    <WeatherIcon
                      kind={currentWeather.icon}
                      className={`size-5 ${iconTintClass(currentWeather.icon)}`}
                    />
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold leading-none text-espresso dark:text-[#f5efe6]">
                      {currentWeather.temperatureC}°C
                      <span className="ml-1.5 text-xs font-medium text-espresso/65 dark:text-[#b8a998]">
                        {currentWeather.condition}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-espresso/60 dark:text-[#b8a998]">
                      {locationLabel} · Updated {formatUpdatedTime(currentWeather.fetchedAt)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={isFetching}
                  aria-label="Refresh weather"
                  className="grid size-7 shrink-0 place-items-center rounded-lg text-espresso/50 transition hover:bg-espresso/5 hover:text-espresso disabled:opacity-50 dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
                >
                  <RefreshCw
                    className={`size-3.5 ${isFetching ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <p className="mt-3 rounded-xl bg-[#f6f1e8] px-3 py-2 text-xs font-medium leading-5 text-espresso/85 dark:bg-[#251d17] dark:text-[#f5efe6]/90">
                {currentWeather.tip}
              </p>

              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-espresso/70 dark:text-[#b8a998]">
                  <Thermometer className="size-3.5 shrink-0 text-caramel dark:text-amber-400" aria-hidden="true" />
                  <dt className="sr-only">Feels like</dt>
                  <dd>Feels {currentWeather.feelsLikeC}°C</dd>
                </div>
                <div className="flex items-center gap-1.5 text-espresso/70 dark:text-[#b8a998]">
                  <Droplets className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <dt className="sr-only">Humidity</dt>
                  <dd>{currentWeather.humidityPct}% humidity</dd>
                </div>
                <div className="flex items-center gap-1.5 text-espresso/70 dark:text-[#b8a998]">
                  <Umbrella className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <dt className="sr-only">Rain chance</dt>
                  <dd>
                    {currentWeather.precipitationProbPct !== null
                      ? `${currentWeather.precipitationProbPct}% rain (3h)`
                      : `${currentWeather.precipitationMm} mm rain`}
                  </dd>
                </div>
                <div className="flex items-center gap-1.5 text-espresso/70 dark:text-[#b8a998]">
                  <Wind className="size-3.5 shrink-0 text-espresso/55 dark:text-[#b8a998]" aria-hidden="true" />
                  <dt className="sr-only">Wind</dt>
                  <dd>{currentWeather.windKmh} km/h wind</dd>
                </div>
              </dl>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-espresso/10 pt-2.5 text-[10px] text-espresso/55 dark:border-white/10 dark:text-[#b8a998]/80">
                <span>Rounded coords (~1 km) · stays in-session</span>
                {variant === "explorer" && !isCurrentLocation && onRequestLocation && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onRequestLocation();
                    }}
                    className="shrink-0 font-semibold text-caramel-ink underline-offset-2 hover:underline dark:text-amber-400"
                  >
                    Use GPS
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-2 text-xs text-espresso/70 dark:text-[#b8a998]">
              <p>{currentError ?? "Loading live weather…"}</p>
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex items-center gap-1 font-semibold text-caramel-ink hover:underline dark:text-amber-400"
              >
                <RefreshCw className="size-3" aria-hidden="true" />
                Try again
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
