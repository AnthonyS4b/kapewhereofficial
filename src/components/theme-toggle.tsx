"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";
import {
  animateThemeToggle,
  getResolvedThemeSnapshot,
  getServerThemeSnapshot,
  subscribeTheme,
} from "@/lib/theme";

interface ThemeToggleProps {
  variant?: "icon" | "menu-item";
  className?: string;
}

function MorphThemeGlyph({ isDark }: { isDark: boolean }) {
  return (
    <span className="relative block size-4" aria-hidden="true">
      <Sun
        className={`absolute inset-0 size-4 text-amber-400 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
          isDark
            ? "scale-100 rotate-0 opacity-100"
            : "scale-50 -rotate-90 opacity-0"
        }`}
      />
      <Moon
        className={`absolute inset-0 size-4 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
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
  const isDark = theme === "dark";
  const nextLabel = isDark ? "Switch to light mode" : "Switch to dark mode";

  if (variant === "menu-item") {
    return (
      <button
        type="button"
        onClick={(event) => animateThemeToggle(event.currentTarget, flushSync)}
        aria-label={nextLabel}
        className={`flex h-11 w-full items-center justify-between rounded-lg border border-espresso/14 bg-white/80 px-3 text-sm font-medium text-espresso transition active:scale-[0.99] hover:border-espresso/30 dark:border-white/14 dark:bg-[#231b16] dark:text-[#f5efe6] dark:hover:border-white/25 ${className}`.trim()}
      >
        <span className="flex items-center gap-2.5">
          <MorphThemeGlyph isDark={isDark} />
          <span>{isDark ? "Light mode" : "Dark mode"}</span>
        </span>
        <span className="font-mono text-[11px] text-espresso/55 dark:text-[#b8a998]">
          {isDark ? "Dark" : "Light"}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(event) => animateThemeToggle(event.currentTarget, flushSync)}
      aria-label={nextLabel}
      title={nextLabel}
      className={`inline-flex size-10 items-center justify-center rounded-lg border border-espresso/14 bg-white/80 text-espresso/75 transition active:scale-92 hover:border-espresso/30 hover:bg-white hover:text-espresso sm:size-9 lg:border-transparent lg:bg-transparent lg:hover:border-transparent lg:hover:bg-espresso/[0.05] dark:border-white/14 dark:bg-[#231b16] dark:text-[#f5efe6]/80 dark:hover:border-white/25 dark:hover:bg-[#2b211b] dark:hover:text-[#f5efe6] dark:lg:border-transparent dark:lg:bg-transparent dark:lg:hover:bg-white/10 ${className}`.trim()}
    >
      <MorphThemeGlyph isDark={isDark} />
    </button>
  );
}
