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
import { playSaveTrail } from "@/lib/save-motion-trail";
import { showToast } from "@/lib/toast";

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
      // Capture geometry before the store update; the button can re-render or
      // unmount (for example inside a map popup) as soon as save state changes.
      const sourceRect = event.currentTarget.getBoundingClientRect();
      const nowSaved = toggleSavedCafe(cafe);
      // Trigger the burst and the flight trail only when saving (not un-saving).
      if (nowSaved) {
        setBursting(true);
        setTimeout(() => setBursting(false), 700);
        playSaveTrail(event.currentTarget, sourceRect);
        showToast({
          id: `save:${cafe.id}`,
          tone: "save",
          title: `Saved ${cafe.name}`,
          description: cafe.city
            ? `${cafe.city} · Synced to shortlist`
            : "Added to your shortlist",
          action: {
            label: "Undo",
            onClick: () => {
              toggleSavedCafe(cafe);
            },
          },
        });
      } else {
        showToast({
          id: `save:${cafe.id}`,
          tone: "info",
          title: `Removed ${cafe.name}`,
          description: "Taken off your saved cafés",
          action: {
            label: "Undo",
            onClick: () => {
              toggleSavedCafe(cafe);
            },
          },
        });
      }
    },
    [auth.user, cafe],
  );

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={saved}
        aria-label={label}
        className={`relative inline-flex h-11 items-center gap-1.5 overflow-visible rounded-full border px-3.5 text-xs font-semibold transition sm:h-8 sm:px-3 ${
          saved
            ? "border-caramel/40 bg-amber-50 text-caramel-ink dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-300"
            : "border-espresso/15 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso dark:border-white/14 dark:bg-[#231c16] dark:text-[#d8cdc0] dark:hover:border-white/28 dark:hover:text-[#f5efe6]"
        } ${className}`}
      >
        <span className="relative flex items-center justify-center">
          {bursting && [0, 1, 2, 3, 4, 5].map((i) => <BurstParticle key={i} index={i} />)}
          <Bookmark
            className={`size-3.5 transition-transform duration-150 ${bursting ? "scale-125" : "scale-100"} ${saved ? "fill-caramel text-caramel dark:fill-amber-400 dark:text-amber-400" : "text-espresso/55 dark:text-[#b8a998]"}`}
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
            ? "border-caramel/40 bg-amber-50 text-caramel-ink dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-300"
            : "border-espresso/15 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso dark:border-white/14 dark:bg-[#231c16] dark:text-[#d8cdc0] dark:hover:border-white/28 dark:hover:text-[#f5efe6]"
        } ${className}`}
      >
        <span className="relative flex items-center justify-center">
          {bursting && [0, 1, 2, 3, 4, 5].map((i) => <BurstParticle key={i} index={i} />)}
          <Bookmark
            className={`size-4 transition-transform duration-150 ${bursting ? "scale-125" : "scale-100"} ${saved ? "fill-caramel text-caramel dark:fill-amber-400 dark:text-amber-400" : "text-caramel dark:text-amber-400"}`}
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
          ? "border-caramel/40 bg-amber-50 text-caramel dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-400"
          : "border-espresso/15 bg-white text-espresso/55 hover:border-espresso/30 hover:text-espresso dark:border-white/14 dark:bg-white/[0.08] dark:text-[#d8cdc0] dark:hover:border-white/28 dark:hover:text-[#f5efe6]"
      } ${className}`}
    >
      {bursting && [0, 1, 2, 3, 4, 5].map((i) => <BurstParticle key={i} index={i} />)}
      <Bookmark
        className={`size-4 transition-transform duration-150 ${bursting ? "scale-125" : "scale-100"} ${saved ? "fill-caramel text-caramel dark:fill-amber-400 dark:text-amber-400" : ""}`}
      />
    </button>
  );
}
