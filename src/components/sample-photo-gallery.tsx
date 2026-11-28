"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Plus,
  X,
} from "lucide-react";
import { getSamplePhotosFor } from "@/lib/sample-photos";

interface SamplePhotoGalleryProps {
  seed: string;
  cafeName: string;
  suggestHref: string;
  variant?: "card" | "banner";
  fallbackGradient?: string;
}

export function SamplePhotoGallery({
  seed,
  cafeName,
  suggestHref,
  variant = "card",
  fallbackGradient,
}: SamplePhotoGalleryProps) {
  const photos = getSamplePhotosFor(seed);
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const active = photos[activeIndex] ?? photos[0];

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

  const lightbox = lightboxOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Sample photos for ${cafeName}`}
      onClick={() => setLightboxOpen(false)}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-espresso/95 p-4 backdrop-blur-sm sm:p-6"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-4xl"
      >
        <div className="mb-3 flex items-center justify-between gap-3 text-cream">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-latte/80">
              Sample preview · {activeIndex + 1} of {photos.length}
            </p>
            <p className="truncate font-display text-lg font-bold">
              {cafeName} — {active.caption}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={suggestHref}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-espresso transition hover:bg-cream"
            >
              <Plus className="size-3.5 text-caramel" />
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
          {photos.map((photo, index) => (
            <Image
              key={photo.src}
              src={photo.src}
              alt={`${photo.alt} (sample preview for ${cafeName})`}
              fill
              sizes="(max-width: 1024px) 100vw, 896px"
              loading="eager"
              priority={index === activeIndex}
              className={`object-cover transition-opacity duration-200 ${
                index === activeIndex
                  ? "opacity-100"
                  : "pointer-events-none opacity-0"
              }`}
              aria-hidden={index !== activeIndex}
            />
          ))}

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
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 sm:mx-auto sm:max-w-md">
          {photos.map((photo, index) => {
            const selected = index === activeIndex;
            return (
              <button
                key={photo.src}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Select sample photo ${index + 1}: ${photo.caption}`}
                aria-pressed={selected}
                className={`relative aspect-video overflow-hidden rounded-lg transition ${
                  selected
                    ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-espresso"
                    : "opacity-60 hover:opacity-100"
                }`}
              >
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  sizes="160px"
                  className="object-cover"
                />
              </button>
            );
          })}
        </div>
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
          <Image
            src={active.src}
            alt={`${active.alt} (sample preview for ${cafeName})`}
            fill
            sizes="100vw"
            className="object-cover"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-espresso/55 via-espresso/15 to-transparent" />
          <div className="mx-auto flex h-full max-w-5xl items-start justify-end px-4 pt-4">
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-full bg-espresso/80 px-3 py-1.5 text-[11px] font-semibold text-cream shadow-sm backdrop-blur-sm transition hover:bg-espresso"
            >
              <Camera className="size-3.5" />
              <span>Sample photos ({photos.length})</span>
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
      <div className="group overflow-hidden rounded-2xl border border-espresso/10 bg-white shadow-sm">
        <div className="relative aspect-video w-full bg-stone-100">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`Expand sample photos for ${cafeName}`}
            className="relative block h-full w-full cursor-zoom-in text-left"
          >
            {photos.map((photo, index) => (
              <Image
                key={photo.src}
                src={photo.src}
                alt={`${photo.alt} (sample preview for ${cafeName})`}
                fill
                sizes="(max-width: 1024px) 100vw, 350px"
                className={`object-cover transition-opacity duration-200 ${
                  index === activeIndex
                    ? "opacity-100"
                    : "pointer-events-none opacity-0"
                }`}
                aria-hidden={index !== activeIndex}
                priority={index === 0}
              />
            ))}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-espresso/55 to-transparent" />
          </button>

          <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-espresso/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-cream backdrop-blur-sm">
            <Camera className="size-3" />
            Sample photo
          </span>

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Open larger photo viewer"
            className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-espresso shadow-sm backdrop-blur-sm transition hover:bg-white"
          >
            <Maximize2 className="size-3" />
            Expand
          </button>

          <button
            type="button"
            onClick={prev}
            aria-label="Previous sample photo"
            className="absolute left-2.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-espresso/70 text-cream opacity-90 shadow-sm backdrop-blur-sm transition hover:bg-espresso sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next sample photo"
            className="absolute right-2.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-espresso/70 text-cream opacity-90 shadow-sm backdrop-blur-sm transition hover:bg-espresso sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <ChevronRight className="size-4" />
          </button>

          <div
            className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5"
            role="tablist"
            aria-label="Choose sample photo"
          >
            {photos.map((photo, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  key={photo.src}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`Photo ${index + 1}: ${photo.caption}`}
                  onClick={() => setActiveIndex(index)}
                  className={`h-1.5 rounded-full transition-all ${
                    selected
                      ? "w-5 bg-white shadow-sm"
                      : "w-1.5 bg-white/55 hover:bg-white/85"
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-espresso/8 bg-stone-50/70 px-3.5 py-2.5">
          <p className="truncate text-[11px] font-medium text-espresso/70">
            {active.caption}{" "}
            <span className="font-mono text-espresso/45">
              · {activeIndex + 1}/{photos.length}
            </span>
          </p>
          <Link
            href={suggestHref}
            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-caramel-ink transition hover:text-espresso"
          >
            <Plus className="size-3" />
            Add real photo
          </Link>
        </div>
      </div>

      {lightbox}
    </>
  );
}
