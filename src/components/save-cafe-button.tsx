"use client";

import { Bookmark } from "lucide-react";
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

  function handleToggle(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (!auth.user) {
      openSignInPrompt({ reason: "save", cafe });
      return;
    }
    toggleSavedCafe(cafe);
  }

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={saved}
        aria-label={label}
        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
          saved
            ? "border-caramel/40 bg-amber-50 text-caramel-ink"
            : "border-espresso/15 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso"
        } ${className}`}
      >
        <Bookmark
          className={`size-3.5 ${saved ? "fill-caramel text-caramel" : "text-espresso/55"}`}
        />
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
        className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg border px-5 text-sm font-semibold transition ${
          saved
            ? "border-caramel/40 bg-amber-50 text-caramel-ink"
            : "border-espresso/15 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso"
        } ${className}`}
      >
        <Bookmark
          className={`size-4 ${saved ? "fill-caramel text-caramel" : "text-caramel"}`}
        />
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
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-xl border transition ${
        saved
          ? "border-caramel/40 bg-amber-50 text-caramel"
          : "border-espresso/15 bg-white text-espresso/55 hover:border-espresso/30 hover:text-espresso"
      } ${className}`}
    >
      <Bookmark
        className={`size-4 ${saved ? "fill-caramel text-caramel" : ""}`}
      />
    </button>
  );
}
