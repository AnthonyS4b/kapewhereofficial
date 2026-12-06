"use client";

import { useEffect, useRef } from "react";
import { Loader2, X } from "lucide-react";
import { STARTER_AREAS, type AreaPreset } from "@/lib/areas";

interface LocationPromptModalProps {
  open: boolean;
  locating: boolean;
  permissionDenied: boolean;
  errorMessage: string | null;
  onAllowLocation: () => void;
  onSelectArea: (area: AreaPreset) => void;
  onDismiss: () => void;
  onBrowseMap?: () => void;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/**
 * Compact location onboarding dialog shown before triggering the browser's
 * native geolocation permission dialog.
 */
export default function LocationPromptModal({
  open,
  locating,
  permissionDenied,
  errorMessage,
  onAllowLocation,
  onSelectArea,
  onDismiss,
  onBrowseMap,
}: LocationPromptModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onDismiss();
        return;
      }

      if (event.key !== "Tab") return;

      const dialog = dialogRef.current;
      if (!dialog) return;

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.offsetParent !== null);

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [open, onDismiss]);

  if (!open) return null;

  // The denied-state copy already explains what to do, so only surface
  // separate errors such as a timeout or unavailable geolocation.
  const statusText = permissionDenied ? null : errorMessage;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-prompt-heading"
      aria-describedby="location-prompt-description"
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-espresso/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        ref={dialogRef}
        className="kw-sheet-enter relative flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-espresso/12 bg-white shadow-2xl dark:border-white/14 dark:bg-[#1c1612] sm:rounded-2xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-espresso/18 dark:bg-white/20 sm:hidden"
        />
        <div className="flex items-start justify-between gap-4 px-5 pb-1 pt-3 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <h2
              id="location-prompt-heading"
              className="font-display text-xl font-bold leading-tight text-espresso dark:text-[#f5efe6] sm:text-2xl"
            >
              {permissionDenied
                ? "Location access is blocked"
                : "Find cafes near you"}
            </h2>
            <p
              id="location-prompt-description"
              className="mt-1.5 text-sm leading-6 text-espresso/65 dark:text-[#b8a998]"
            >
              {permissionDenied
                ? "Enable location in your browser's site settings, then try again — or pick a neighborhood below."
                : "Use your location to see nearby cafes, live hours, and routes."}
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onDismiss}
            aria-label="Close location prompt"
            className="-mr-1 -mt-1 grid size-10 shrink-0 place-items-center rounded-full text-espresso/45 transition hover:bg-espresso/5 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6] sm:size-8"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="kw-sheet-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-4 sm:px-6 sm:pb-6">
          {statusText && (
            <div
              role="alert"
              className="mb-4 rounded-lg bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-950 dark:border dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-200"
            >
              {statusText}
            </div>
          )}

          <button
            type="button"
            onClick={onAllowLocation}
            disabled={locating}
            aria-busy={locating}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-espresso px-4 text-sm font-semibold text-cream shadow-sm transition active:scale-[0.98] hover:bg-espresso/90 disabled:cursor-wait disabled:opacity-75 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
          >
            {locating && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            {locating
              ? "Getting your location…"
              : permissionDenied
                ? "Try location access again"
                : "Find cafes near me"}
          </button>

          <button
            type="button"
            onClick={onBrowseMap ?? onDismiss}
            className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-xl border border-espresso/15 bg-white px-4 text-sm font-semibold text-espresso transition active:scale-[0.98] hover:border-espresso/30 hover:bg-stone-50 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
          >
            Browse the map instead
          </button>

          <div className="mt-5 border-t border-espresso/10 pt-4 dark:border-white/10">
            <p className="text-[11px] font-semibold text-espresso/55 dark:text-[#b8a998]">
              Or pick a neighborhood
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {STARTER_AREAS.map((area) => (
                <button
                  key={area.name}
                  type="button"
                  onClick={() => onSelectArea(area)}
                  className="inline-flex items-center rounded-full border border-espresso/12 bg-white px-3 py-1.5 text-xs font-medium text-espresso/80 transition hover:border-caramel/40 hover:bg-amber-50/70 hover:text-espresso dark:border-white/14 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-amber-400/50"
                >
                  {area.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
