"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
} from "lucide-react";
import type { CafeRealPhoto } from "@/lib/cafe-photos";

interface CafePhotoGalleryProps {
  cafeName: string;
  suggestHref: string;
  variant?: "card" | "banner";
  fallbackGradient?: string;
  spotKey?: string;
  osmImage?: string | null;
  wikimediaCommons?: string | null;
  wikidataId?: string | null;
  /** Optional server-loaded real lead photo (avoids a flash before fetch). */
  initialPhoto?: CafeRealPhoto | null;
}

export function CafePhotoGallery({
  cafeName,
  suggestHref,
  variant = "card",
  fallbackGradient,
  spotKey,
  osmImage,
  wikimediaCommons,
  wikidataId,
  initialPhoto = null,
}: CafePhotoGalleryProps) {
  const [fetchState, setFetchState] = useState<{
    query: string;
    photos: CafeRealPhoto[];
  } | null>(null);
  const [failedUrls, setFailedUrls] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const photoQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (spotKey) params.set("spotKey", spotKey);
    if (osmImage) params.set("image", osmImage);
    if (wikimediaCommons) params.set("commons", wikimediaCommons);
    if (wikidataId) params.set("wikidata", wikidataId);
    return params.toString();
  }, [osmImage, spotKey, wikidataId, wikimediaCommons]);

  useEffect(() => {
    if (!photoQuery) return;
    const controller = new AbortController();

    async function loadRealPhotos() {
      try {
        const res = await fetch(`/api/cafe-photos?${photoQuery}`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!res.ok) {
          setFetchState({ query: photoQuery, photos: [] });
          return;
        }
        const json = (await res.json()) as { photos?: CafeRealPhoto[] };
        if (controller.signal.aborted) return;
        const photos = Array.isArray(json.photos) ? json.photos : [];
        setFetchState({ query: photoQuery, photos });
        setActiveIndex(0);
      } catch {
        if (!controller.signal.aborted) {
          setFetchState({ query: photoQuery, photos: [] });
        }
      }
    }

    void loadRealPhotos();
    return () => controller.abort();
  }, [photoQuery]);

  const loading = Boolean(photoQuery) && fetchState?.query !== photoQuery;
  const loadedPhotos = useMemo(() => {
    if (fetchState?.query === photoQuery) {
      return fetchState.photos;
    }
    return initialPhoto ? [initialPhoto] : [];
  }, [fetchState, initialPhoto, photoQuery]);

  const photos = useMemo(
    () => loadedPhotos.filter((photo) => !failedUrls.has(photo.url)),
    [failedUrls, loadedPhotos],
  );

  const safeIndex = photos.length > 0 ? activeIndex % photos.length : 0;
  const active = photos[safeIndex] ?? photos[0] ?? null;

  const markRealFailed = useCallback((url: string) => {
    setFailedUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  }, []);

  const prev = useCallback(() => {
    if (photos.length === 0) return;
    setActiveIndex((i) => (i - 1 + photos.length) % photos.length);
  }, [photos.length]);

  const next = useCallback(() => {
    if (photos.length === 0) return;
    setActiveIndex((i) => (i + 1) % photos.length);
  }, [photos.length]);

  useEffect(() => {
    if (!lightboxOpen || photos.length === 0) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setLightboxOpen(false);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        prev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [lightboxOpen, photos.length, prev, next]);

  const renderPhotoMedia = (
    photo: CafeRealPhoto,
    className: string,
    priority: boolean,
    hidden = false,
  ) => (
    // External OSM/Wikimedia/Supabase photo domains are dynamic, so use native <img> with error fallback.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={photo.id}
      src={photo.url}
      alt={`${photo.caption} (${cafeName})`}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => markRealFailed(photo.url)}
      className={`absolute inset-0 h-full w-full ${className}`}
      aria-hidden={hidden || undefined}
    />
  );

  const lightbox =
    lightboxOpen && active ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Photos for ${cafeName}`}
        onClick={() => setLightboxOpen(false)}
        className="fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-y-auto bg-espresso/95 p-4 backdrop-blur-sm sm:p-6"
      >
        <div
          onClick={(event) => event.stopPropagation()}
          className="w-full max-w-4xl"
        >
          <div className="mb-3 flex items-center justify-between gap-3 text-cream">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-latte/80">
                Cafe photo · {safeIndex + 1} of {photos.length}
              </p>
              <p className="truncate font-display text-lg font-bold">
                {cafeName} — {active.caption}
              </p>
              {active.attribution && (
                <p className="truncate text-[11px] text-latte/75">
                  {active.attribution}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={suggestHref}
                className="inline-flex h-9 items-center rounded-full bg-white px-3.5 text-xs font-semibold text-espresso transition hover:bg-cream"
              >
                Add photo
              </Link>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close photo viewer"
                className="grid size-9 place-items-center rounded-full bg-white/15 text-cream transition hover:bg-white/25"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black/40 shadow-2xl ring-1 ring-white/15">
            {photos.map((photo, index) =>
              renderPhotoMedia(
                photo,
                `object-cover transition-opacity duration-200 ${
                  index === safeIndex
                    ? "opacity-100"
                    : "pointer-events-none opacity-0"
                }`,
                index === safeIndex,
                index !== safeIndex,
              ),
            )}

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prev}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-espresso/75 text-cream shadow-md backdrop-blur-sm transition hover:bg-espresso"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-espresso/75 text-cream shadow-md backdrop-blur-sm transition hover:bg-espresso"
                >
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
          </div>

          {photos.length > 1 && (
            <div className="mt-3 grid grid-cols-3 gap-2 sm:mx-auto sm:max-w-md">
              {photos.map((photo, index) => {
                const selected = index === safeIndex;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    aria-label={`Select photo ${index + 1}: ${photo.caption}`}
                    aria-pressed={selected}
                    className={`relative aspect-video overflow-hidden rounded-lg transition ${
                      selected
                        ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-espresso"
                        : "opacity-60 hover:opacity-100"
                    }`}
                  >
                    {renderPhotoMedia(photo, "object-cover", false)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    ) : null;

  // Banner empty/loading state keeps the exact hero height so the overlapping card stays aligned.
  if (variant === "banner") {
    if (!active) {
      return (
        <div
          className="relative h-56 overflow-hidden sm:h-72"
          style={
            fallbackGradient ? { backgroundImage: fallbackGradient } : undefined
          }
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/50 via-espresso/10 to-transparent" />
          {!loading && (
            <div className="mx-auto flex h-full max-w-5xl items-start justify-end px-4 pt-4">
              <Link
                href={suggestHref}
                className="relative inline-flex items-center gap-1.5 rounded-full bg-espresso/80 px-3 py-1.5 text-[11px] font-semibold text-cream shadow-sm backdrop-blur-sm transition hover:bg-espresso"
              >
                <Camera className="size-3.5 opacity-85" aria-hidden="true" />
                <span>No photos yet · Add photo</span>
              </Link>
            </div>
          )}
        </div>
      );
    }

    return (
      <>
        <div
          className="relative h-56 overflow-hidden sm:h-72"
          style={
            fallbackGradient ? { backgroundImage: fallbackGradient } : undefined
          }
        >
          {renderPhotoMedia(active, "object-cover", true)}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/55 via-espresso/15 to-transparent" />
          <div className="mx-auto flex h-full max-w-5xl items-start justify-end px-4 pt-4">
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-full bg-espresso/80 px-3 py-1.5 text-[11px] font-semibold text-cream shadow-sm backdrop-blur-sm transition hover:bg-espresso"
            >
              <span>Photos ({photos.length})</span>
              <Maximize2 className="size-3 opacity-80" />
            </button>
          </div>
        </div>
        {lightbox}
      </>
    );
  }

  // Card variant: loading shimmer
  if (!active && loading) {
    return (
      <div
        aria-busy="true"
        aria-label={`Loading photos for ${cafeName}`}
        className="flex h-36 items-center justify-center rounded-2xl border border-espresso/10 bg-stone-100/75 dark:border-white/10 dark:bg-[#1c1612]"
      >
        <div className="flex items-center gap-2 text-xs font-medium text-espresso/50 dark:text-[#b8a998]">
          <Camera className="size-4 animate-pulse" aria-hidden="true" />
          Checking for real photos…
        </div>
      </div>
    );
  }

  // Card variant: honest empty state when no real photos exist yet
  if (!active) {
    return (
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-espresso/18 bg-white/80 p-5 dark:border-white/15 dark:bg-[#1c1612] sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-stone-100 text-espresso/55 dark:bg-[#251d17] dark:text-[#b8a998]">
            <Camera className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
              No photos yet
            </p>
            <p className="mt-0.5 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
              We only show real photos of {cafeName}. Been here? Upload the
              storefront, seating, or sockets.
            </p>
          </div>
        </div>
        <Link
          href={suggestHref}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-espresso px-3.5 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
        >
          <Camera className="size-3.5" aria-hidden="true" />
          Add photo
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="group overflow-hidden rounded-2xl bg-white dark:bg-[#1c1612]">
        <div className="relative aspect-video w-full bg-stone-100 dark:bg-[#251d17]">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`Expand photos for ${cafeName}`}
            className="relative block h-full w-full cursor-zoom-in text-left"
          >
            {photos.map((photo, index) =>
              renderPhotoMedia(
                photo,
                `object-cover transition-opacity duration-200 ${
                  index === safeIndex
                    ? "opacity-100"
                    : "pointer-events-none opacity-0"
                }`,
                index === 0,
                index !== safeIndex,
              ),
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-espresso/55 to-transparent" />
          </button>

          <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center rounded-full bg-espresso/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-cream backdrop-blur-sm">
            Cafe photo
          </span>

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Open larger photo viewer"
            className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-espresso shadow-sm backdrop-blur-sm transition hover:bg-white"
          >
            <Maximize2 className="size-3" />
            Expand
          </button>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  prev();
                }}
                aria-label="Previous photo"
                className="absolute left-2.5 top-1/2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-espresso/75 text-cream opacity-95 shadow-sm backdrop-blur-sm transition hover:bg-espresso sm:size-8 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:focus-visible:opacity-100"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  next();
                }}
                aria-label="Next photo"
                className="absolute right-2.5 top-1/2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-espresso/75 text-cream opacity-95 shadow-sm backdrop-blur-sm transition hover:bg-espresso sm:size-8 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:focus-visible:opacity-100"
              >
                <ChevronRight className="size-4" />
              </button>

              <div
                className="absolute bottom-1.5 left-1/2 z-10 flex -translate-x-1/2 items-center"
                role="tablist"
                aria-label="Choose photo"
              >
                {photos.map((photo, index) => {
                  const selected = index === safeIndex;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`Photo ${index + 1}: ${photo.caption}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        setActiveIndex(index);
                      }}
                      className="flex h-7 items-center justify-center px-1.5"
                    >
                      <span
                        aria-hidden="true"
                        className={`block h-1.5 rounded-full transition-all ${
                          selected
                            ? "w-5 bg-white shadow-sm"
                            : "w-1.5 bg-white/55 hover:bg-white/85"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-espresso/8 bg-stone-50/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-[#211a14]">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-espresso/70 dark:text-[#b8a998]">
              {active.caption}{" "}
              <span className="font-mono text-espresso/65 dark:text-[#b8a998]/70">
                · {safeIndex + 1}/{photos.length}
              </span>
            </p>
            {active.attribution && (
              <p className="truncate text-[11px] text-espresso/55 dark:text-[#b8a998]/75">
                {active.attribution}
              </p>
            )}
          </div>
          <Link
            href={suggestHref}
            className="inline-flex shrink-0 items-center text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
          >
            Add photo
          </Link>
        </div>
      </div>

      {lightbox}
    </>
  );
}
