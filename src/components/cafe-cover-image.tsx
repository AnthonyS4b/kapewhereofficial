"use client";

import { useState } from "react";
import { Camera } from "lucide-react";

interface CafeCoverImageProps {
  src: string | null | undefined;
  alt: string;
}

/**
 * Renders a cafe's real cover photo when available, or falls back to a clean
 * "No photo yet" placeholder over the card's warm gradient background.
 */
export function CafeCoverImage({ src, alt }: CafeCoverImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-espresso/60">
        <Camera className="size-5 opacity-75" aria-hidden="true" />
        <span className="text-[11px] font-semibold tracking-wide">
          No photo yet
        </span>
      </div>
    );
  }

  return (
    // Dynamic Supabase/external cover photo URLs are resolved at runtime.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src!}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src!)}
      className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
    />
  );
}
