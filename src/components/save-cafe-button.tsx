"use client";

import { Bookmark } from "lucide-react";
import { useState, useCallback } from "react";
import { openSignInPrompt, useAuthSession } from "@/lib/auth-client";
import {
  isCafeSaved,
  toggleSavedCafe,
  useSavedCafes,
  type SaveableCafe,
} from "@/lib/saved-cafes";

interface SaveCafeButtonProps {
  cafe: SaveableCafe;
  variant?: "icon" | "pill" | "button";
  className?: string;
}

/** Tiny floating particle shown during the save burst animation. */
function BurstParticle({ index }: { index: number }) {
  const angle = (index / 6) * 360;
  const delay = index * 40;
  return (
    <span
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
      aria-hidden
    >
      <span
        className="absolute h-1.5 w-1.5 rounded-full bg-caramel opacity-0"
        style={{
          animation: `kw-burst 600ms ${delay}ms ease-out forwards`,
          transform: `rotate(${angle}deg) translateY(-2px)`,
        }}
      />
    </span>
  );
}

/**
 * Bookmark toggle for shortlisting cafes. Prompts Google sign-in if the user
 * is not signed in.
 */
export function SaveCafeButton({
  cafe,
  variant = "icon",
  className = "",
}: SaveCafeButtonProps) {
  const auth = useAuthSession();
  const savedList = useSavedCafes();
  const saved = Boolean(auth.user) && isCafeSaved(savedList, cafe.id);
  const label = saved ? `Remove ${cafe.name} from saved` : `Save ${cafe.name}`;

  const [bursting, setBursting] = useState(false);

  const handleToggle = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      if (!auth.user) {
        openSignInPrompt({ reason: "save", cafe });
        return;
      }
      // Trigger burst only when saving (not un-saving)
      if (!saved) {
        setBursting(true);
        setTimeout(() => setBursting(false), 700);
      }
      toggleSavedCafe(cafe);
    },
    [auth.user, cafe, saved],
  );

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={saved}
        aria-label={label}
        className={`relative inline-flex h-8 items-center gap-1.5 overflow-visible rounded-full border px-3 text-xs font-semibold transition ${
          saved
            ? "border-caramel/40 bg-amber-50 text-caramel-ink"
            : "border-espresso/15 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso"
        } ${className}`}
      >
        <span className="relative flex items-center justify-center">
          {bursting && [0, 1, 2, 3, 4, 5].map((i) => <BurstParticle key={i} index={i} />)}
          <Bookmark
            className={`size-3.5 transition-transform duration-150 ${bursting ? "scale-125" : "scale-100"} ${saved ? "fill-caramel text-caramel" : "text-espresso/55"}`}
          />
        </span>
        {saved ? "Saved" : "Save"}
      </button>
    );
  }

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={saved}
        aria-label={label}
        className={`relative inline-flex h-11 items-center justify-center gap-2 overflow-visible rounded-lg border px-5 text-sm font-semibold transition ${
          saved
            ? "border-caramel/40 bg-amber-50 text-caramel-ink"
            : "border-espresso/15 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso"
        } ${className}`}
      >
        <span className="relative flex items-center justify-center">
          {bursting && [0, 1, 2, 3, 4, 5].map((i) => <BurstParticle key={i} index={i} />)}
          <Bookmark
            className={`size-4 transition-transform duration-150 ${bursting ? "scale-125" : "scale-100"} ${saved ? "fill-caramel text-caramel" : "text-caramel"}`}
          />
        </span>
        {saved ? "Saved" : "Save cafe"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={saved}
      aria-label={label}
      title={saved ? "Saved" : "Save cafe"}
      className={`relative inline-flex size-9 shrink-0 items-center justify-center overflow-visible rounded-xl border transition ${
        saved
          ? "border-caramel/40 bg-amber-50 text-caramel"
          : "border-espresso/15 bg-white text-espresso/55 hover:border-espresso/30 hover:text-espresso"
      } ${className}`}
    >
      {bursting && [0, 1, 2, 3, 4, 5].map((i) => <BurstParticle key={i} index={i} />)}
      <Bookmark
        className={`size-4 transition-transform duration-150 ${bursting ? "scale-125" : "scale-100"} ${saved ? "fill-caramel text-caramel" : ""}`}
      />
    </button>
  );
}
