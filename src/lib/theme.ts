export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "kw-theme";
const THEME_CHANGE_EVENT = "kw-theme-change";

export const THEME_INIT_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var s=localStorage.getItem(k);var m=window.matchMedia('(prefers-color-scheme: dark)').matches;var d=s==='dark'||(s!=='light'&&m);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',d?'#14100d':'#faf7f2');}catch(e){}})();`;

function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === "dark") return "dark";
  if (pref === "light") return "light";
  if (typeof window !== "undefined") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "light";
}

export function getThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    // Storage may be unavailable in restricted contexts.
  }
  return "system";
}

export function applyTheme(pref: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(pref);
  if (typeof document !== "undefined") {
    const isDark = resolved === "dark";
    const root = document.documentElement;
    root.classList.toggle("dark", isDark);
    root.style.colorScheme = resolved;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", isDark ? "#14100d" : "#faf7f2");
    }
  }
  return resolved;
}

export function setThemePreference(pref: ThemePreference) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Ignore storage errors.
  }
  applyTheme(pref);
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function toggleResolvedTheme() {
  const current = getResolvedThemeSnapshot();
  setThemePreference(current === "dark" ? "light" : "dark");
}

interface ViewTransitionHandle {
  ready: Promise<void>;
  finished: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionHandle;
};

let fadeTimerId: number | null = null;

export function animateThemePreference(
  pref: ThemePreference,
  originElement?: HTMLElement | null,
  commitUpdate: (fn: () => void) => void = (fn) => fn(),
) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    setThemePreference(pref);
    return;
  }

  const resolvedBefore = getResolvedThemeSnapshot();
  const resolvedNext = resolveTheme(pref);
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  if (reducedMotion || resolvedNext === resolvedBefore) {
    commitUpdate(() => setThemePreference(pref));
    return;
  }

  const root = document.documentElement;
  const doc = document as DocumentWithViewTransition;

  if (typeof doc.startViewTransition === "function") {
    const rect = originElement?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : 32;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    root.dataset.themeTransitioning = "true";

    let transition: ViewTransitionHandle;
    try {
      transition = doc.startViewTransition(() => {
        commitUpdate(() => setThemePreference(pref));
      });
    } catch {
      delete root.dataset.themeTransitioning;
      commitUpdate(() => setThemePreference(pref));
      return;
    }

    void transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 440,
            easing: "cubic-bezier(0.16, 1, 0.3, 1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {
        // Ignore aborted or skipped view transitions.
      });

    void transition.finished.finally(() => {
      delete root.dataset.themeTransitioning;
    });
    return;
  }

  // Smooth surface crossfade fallback for browsers without View Transitions.
  if (fadeTimerId !== null) {
    window.clearTimeout(fadeTimerId);
  }
  root.dataset.themeFade = "true";
  setThemePreference(pref);
  fadeTimerId = window.setTimeout(() => {
    delete root.dataset.themeFade;
    fadeTimerId = null;
  }, 240);
}

/**
 * Toggles light/dark mode with a radial View Transition sweep radiating from
 * the trigger's coordinates, falling back cleanly under reduced motion or
 * browsers without View Transitions support.
 */
export function animateThemeToggle(
  originElement?: HTMLElement | null,
  commitUpdate: (fn: () => void) => void = (fn) => fn(),
) {
  const nextPref: ThemePreference =
    getResolvedThemeSnapshot() === "dark" ? "light" : "dark";
  animateThemePreference(nextPref, originElement, commitUpdate);
}

export function getThemePreferenceSnapshot(): ThemePreference {
  return getThemePreference();
}

export function getServerThemePreferenceSnapshot(): ThemePreference {
  return "system";
}

export function getResolvedThemeSnapshot(): ResolvedTheme {
  if (typeof document !== "undefined") {
    return document.documentElement.classList.contains("dark")
      ? "dark"
      : "light";
  }
  return "light";
}

export function getServerThemeSnapshot(): ResolvedTheme {
  return "light";
}

export function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onMediaChange = () => {
    if (getThemePreference() === "system") {
      applyTheme("system");
    }
    callback();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) {
      applyTheme(getThemePreference());
      callback();
    }
  };
  const onCustom = () => callback();

  media.addEventListener("change", onMediaChange);
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, onCustom);

  return () => {
    media.removeEventListener("change", onMediaChange);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, onCustom);
  };
}
