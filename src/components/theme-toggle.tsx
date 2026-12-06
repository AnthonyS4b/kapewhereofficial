"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Moon, Smartphone, Sun } from "lucide-react";
import {
  animateThemePreference,
  animateThemeToggle,
  getResolvedThemeSnapshot,
  getServerThemePreferenceSnapshot,
  getServerThemeSnapshot,
  getThemePreferenceSnapshot,
  subscribeTheme,
} from "@/lib/theme";

const APPEARANCE_OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Smartphone },
] as const;

interface ThemeToggleProps {
  variant?: "icon" | "menu-item";
  className?: string;
}

function MorphThemeGlyph({
  isDark,
  className = "size-4",
}: {
  isDark: boolean;
  className?: string;
}) {
  return (
    <span className={`relative block ${className}`} aria-hidden="true">
      <Sun
        className={`absolute inset-0 size-full text-amber-400 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
          isDark
            ? "scale-100 rotate-0 opacity-100"
            : "scale-50 -rotate-90 opacity-0"
        }`}
      />
      <Moon
        className={`absolute inset-0 size-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
          isDark
            ? "scale-50 rotate-90 opacity-0"
            : "scale-100 rotate-0 opacity-100"
        }`}
      />
    </span>
  );
}

export function ThemeToggle({
  variant = "icon",
  className = "",
}: ThemeToggleProps) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getResolvedThemeSnapshot,
    getServerThemeSnapshot,
  );
  const preference = useSyncExternalStore(
    subscribeTheme,
    getThemePreferenceSnapshot,
    getServerThemePreferenceSnapshot,
  );
  const isDark = theme === "dark";
  const nextLabel = isDark ? "Switch to light mode" : "Switch to dark mode";

  if (variant === "menu-item") {
    return (
      <div
        role="radiogroup"
        aria-label="Theme appearance"
        className={`grid grid-cols-3 gap-1 rounded-2xl bg-[#f4efe6] p-1 dark:bg-[#251d17] ${className}`.trim()}
      >
        {APPEARANCE_OPTIONS.map((option) => {
          const Icon = option.icon;
          const active = preference === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={(event) =>
                animateThemePreference(
                  option.value,
                  event.currentTarget,
                  flushSync,
                )
              }
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition active:scale-[0.98] touch-manipulation ${
                active
                  ? "bg-espresso text-cream shadow-sm dark:bg-amber-400 dark:text-[#14100d]"
                  : "text-espresso/70 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
              }`}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={(event) => animateThemeToggle(event.currentTarget, flushSync)}
      aria-label={nextLabel}
      title={nextLabel}
      className={`inline-flex size-11 items-center justify-center rounded-full bg-transparent text-espresso/75 transition hover:bg-espresso/[0.06] hover:text-espresso active:scale-92 active:bg-espresso/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel touch-manipulation dark:text-[#f5efe6]/80 dark:hover:bg-white/10 dark:hover:text-[#f5efe6] dark:active:bg-white/16 ${className}`.trim()}
    >
      <MorphThemeGlyph isDark={isDark} className="size-5" />
    </button>
  );
}
