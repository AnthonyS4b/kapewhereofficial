"use client";

import { useEffect, useRef } from "react";

const PIXEL_SIZE = 2;

// Classic 8x8 Bayer ordered dithering threshold matrix normalized by 64.
const BAYER_8X8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
] as const;

export type DitherVariant = "hero" | "subtle";

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function renderMinimalistDither(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  variant: DitherVariant,
) {
  const cw = Math.max(1, Math.ceil(width / PIXEL_SIZE));
  const ch = Math.max(1, Math.ceil(height / PIXEL_SIZE));

  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const image = ctx.createImageData(cw, ch);
  const data = image.data;
  const maxDensity = variant === "hero" ? 0.34 : 0.24;

  for (let y = 0; y < ch; y++) {
    const v = y / ch;
    const row = BAYER_8X8[y & 7];
    // Seamless fade before bottom edge so sections never show a hard seam.
    const bottomFade = 1 - smoothstep(0.62, 0.98, v);

    for (let x = 0; x < cw; x++) {
      const u = x / cw;

      const dx1 = (u - 0.9) / 0.44;
      const dy1 = (v - 0.14) / 0.68;
      const mainCluster = Math.exp(-(dx1 * dx1 + dy1 * dy1));

      const dx2 = (u - 0.06) / 0.24;
      const dy2 = (v - 0.06) / 0.38;
      const cornerAccent = 0.28 * Math.exp(-(dx2 * dx2 + dy2 * dy2));

      const wave = 0.025 * Math.sin(u * 7 + v * 3);
      const copySafeFade = 0.25 + 0.75 * smoothstep(0.18, 0.78, u);

      const density =
        clamp01(
          Math.max(mainCluster * maxDensity, cornerAccent * maxDensity) + wave,
        ) *
        copySafeFade *
        bottomFade;

      const threshold = row[x & 7] / 64;
      if (density <= threshold) continue;

      // Blend sparse warm caramel flecks subtly into primary latte dots.
      const accentThreshold = BAYER_8X8[(y + 3) & 7][(x + 5) & 7] / 64;
      const isCaramelFleck = density * 0.65 > accentThreshold;
      const idx = (y * cw + x) * 4;

      if (isCaramelFleck) {
        // Softened #b45309 caramel speck
        data[idx] = 180;
        data[idx + 1] = 83;
        data[idx + 2] = 9;
        data[idx + 3] = Math.round(42 + density * 95);
      } else {
        // Warm latte tone harmonizing with #e8dccb / #faf7f2
        data[idx] = 214;
        data[idx + 1] = 196;
        data[idx + 2] = 171;
        data[idx + 3] = Math.round(95 + density * 145);
      }
    }
  }

  ctx.putImageData(image, 0, 0);
}

/**
 * Minimalist 8x8 Bayer ordered-dither wash in KapeWhere's cream, latte, and caramel palette.
 */
export default function DitherBackground({
  variant = "hero",
}: {
  variant?: DitherVariant;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    const paint = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      renderMinimalistDither(canvas, rect.width, rect.height, variant);
    };

    paint();

    const observer = new ResizeObserver(() => {
      paint();
    });
    observer.observe(host);

    return () => observer.disconnect();
  }, [variant]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full dark:opacity-20"
        style={{ imageRendering: "pixelated" }}
      />
    </div>
  );
}
