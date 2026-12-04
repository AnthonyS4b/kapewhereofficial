"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}

/**
 * Progressive scroll-triggered arrival: content stays visible by default on SSR
 * and above the fold; only elements starting below the initial viewport settle smoothly
 * into view once observed.
 */
export function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reducedMotion || typeof IntersectionObserver === "undefined") return;

    const rect = el.getBoundingClientRect();
    // Elements already in or near the initial fold stay visible without a flash.
    if (rect.top <= window.innerHeight * 0.92) return;

    el.dataset.state = "hidden";
    if (delayMs > 0) {
      el.style.transitionDelay = `${delayMs}ms`;
    }

    let timerId: number | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.dataset.state = "visible";
            observer.disconnect();
            if (delayMs > 0) {
              timerId = window.setTimeout(() => {
                el.style.transitionDelay = "";
              }, delayMs + 450);
            }
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [delayMs]);

  return (
    <div ref={ref} className={`kw-reveal ${className}`.trim()}>
      {children}
    </div>
  );
}
