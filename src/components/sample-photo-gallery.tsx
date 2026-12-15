"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
} from "lucide-react";
import type { CafeRealPhoto } from "@/lib/cafe-photos";
import { getSamplePhotosFor } from "@/lib/sample-photos";

interface SamplePhotoGalleryProps {
  seed: string;
  cafeName: string;
  suggestHref: string;
  variant?: "card" | "banner";
  fallbackGradient?: string;
  spotKey?: string;
  osmImage?: string | null;
  wikimediaCommons?: string | null;
  wikidataId?: string | null;
}

interface GalleryPhoto {
  key: string;
  src: string;
  alt: string;
  caption: string;
  attribution: string | null;
  isReal: boolean;
}

export function SamplePhotoGallery({
  seed,
  cafeName,
  suggestHref,
  variant = "card",
  fallbackGradient,
  spotKey,
  osmImage,
  wikimediaCommons,
  wikidataId,
}: SamplePhotoGalleryProps) {
  const samplePhotos = useMemo(() => getSamplePhotosFor(seed), [seed]);
  const [realPhotos, setRealPhotos] = useState<CafeRealPhoto[]>([]);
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
        if (!res.ok || controller.signal.aborted) return;
        const json = (await res.json()) as { photos?: CafeRealPhoto[] };
        if (controller.signal.aborted) return;
        if (Array.isArray(json.photos) && json.photos.length > 0) {
          setRealPhotos(json.photos);
          setActiveIndex(0);
        }
      } catch {
        // Silently keep sample photos if live photo lookup fails.
      }
    }

    void loadRealPhotos();
    return () => controller.abort();
  }, [photoQuery]);

  const usableRealPhotos = useMemo(
    () => realPhotos.filter((photo) => !failedUrls.has(photo.url)),
    [failedUrls, realPhotos],
  );

  const hasRealPhotos = usableRealPhotos.length > 0;
  const photos: GalleryPhoto[] = useMemo(
    () =>
      hasRealPhotos
        ? usableRealPhotos.map((photo) => ({
            key: photo.id,
            src: photo.url,
            alt: `${photo.caption} (${cafeName})`,
            caption: photo.caption,
            attribution: photo.attribution,
            isReal: true,
          }))
        : samplePhotos.map((photo) => ({
            key: photo.src,
            src: photo.src,
            alt: `${photo.alt} (sample preview for ${cafeName})`,
            caption: photo.caption,
            attribution: null,
            isReal: false,
          })),
    [cafeName, hasRealPhotos, samplePhotos, usableRealPhotos],
  );

  const safeIndex = photos.length > 0 ? activeIndex % photos.length : 0;
  const active = photos[safeIndex] ?? photos[0];

  const markRealFailed = useCallback((url: string) => {
    setFailedUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  }, []);

  const prev = useCallback(() => {
    setActiveIndex((i) => (i - 1 + photos.length) % photos.length);
  }, [photos.length]);

  const next = useCallback(() => {
    setActiveIndex((i) => (i + 1) % photos.length);
  }, [photos.length]);

  useEffect(() => {
    if (!lightboxOpen) return;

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
  }, [lightboxOpen, prev, next]);

  const renderPhotoMedia = (
    photo: GalleryPhoto,
    sizes: string,
    className: string,
    priority: boolean,
    hidden = false,
  ) =>
    photo.isReal ? (
      // External OSM/Wikimedia/Supabase photo domains are dynamic, so use native <img> with error fallback.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={photo.key}
        src={photo.src}
        alt={photo.alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        onError={() => markRealFailed(photo.src)}
        className={`absolute inset-0 h-full w-full ${className}`}
        aria-hidden={hidden || undefined}
      />
    ) : (
      <Image
        key={photo.key}
        src={photo.src}
        alt={photo.alt}
        fill
        sizes={sizes}
        priority={priority}
        className={className}
        aria-hidden={hidden || undefined}
      />
    );

  const lightbox = lightboxOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${hasRealPhotos ? "Photos" : "Sample photos"} for ${cafeName}`}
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
              {hasRealPhotos ? "Cafe photo" : "Sample preview"} ·{" "}
              {safeIndex + 1} of {photos.length}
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
              Add real photo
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
              "(max-width: 1024px) 100vw, 896px",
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
                  key={photo.key}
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
                  {renderPhotoMedia(photo, "160px", "object-cover", false)}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  ) : null;

  if (variant === "banner") {
    return (
      <>
        <div
          className="relative h-56 overflow-hidden sm:h-72"
          style={
            fallbackGradient ? { backgroundImage: fallbackGradient } : undefined
          }
        >
          {renderPhotoMedia(active, "100vw", "object-cover", true)}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/55 via-espresso/15 to-transparent" />
          <div className="mx-auto flex h-full max-w-5xl items-start justify-end px-4 pt-4">
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-full bg-espresso/80 px-3 py-1.5 text-[11px] font-semibold text-cream shadow-sm backdrop-blur-sm transition hover:bg-espresso"
            >
              <span>
                {hasRealPhotos ? "Photos" : "Sample photos"} ({photos.length})
              </span>
              <Maximize2 className="size-3 opacity-80" />
            </button>
          </div>
        </div>
        {lightbox}
      </>
    );
  }

  return (
    <>
      <div className="group overflow-hidden rounded-2xl bg-white dark:bg-[#1c1612]">
        <div className="relative aspect-video w-full bg-stone-100">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`Expand photos for ${cafeName}`}
            className="relative block h-full w-full cursor-zoom-in text-left"
          >
            {photos.map((photo, index) =>
              renderPhotoMedia(
                photo,
                "(max-width: 1024px) 100vw, 350px",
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
            {hasRealPhotos ? "Cafe photo" : "Sample photo"}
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
                      key={photo.key}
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
          <p className="truncate text-xs font-medium text-espresso/70 dark:text-[#b8a998]">
            {active.caption}{" "}
            <span className="font-mono text-espresso/65 dark:text-[#b8a998]/70">
              · {safeIndex + 1}/{photos.length}
            </span>
          </p>
          <Link
            href={suggestHref}
            className="inline-flex shrink-0 items-center text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
          >
            Add real photo
          </Link>
        </div>
      </div>

      {lightbox}
    </>
  );
}
