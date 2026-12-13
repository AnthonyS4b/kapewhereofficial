/**
 * Plays a one-shot "saved" motion trail: a bookmark glyph flies from the
 * save button to the saved-cafes anchor in the header, leaving a comet-like
 * stream of particles behind it.
 *
 * The effect is purely decorative, uses no React state, and cleans up after
 * itself. It is skipped entirely when reduced motion is requested.
 */

type Point = { x: number; y: number };

const PARTICLES = 9;
const FLIGHT_MS = 680;
const PARTICLE_MS = 600;
const PARTICLE_STAGGER_MS = 24;

function centerOf(rect: DOMRect): Point {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function pointOnCurve(from: Point, control: Point, to: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * from.x + 2 * mt * t * control.x + t * t * to.x,
    y: mt * mt * from.y + 2 * mt * t * control.y + t * t * to.y,
  };
}

function frame(point: Point, scale: number, rotate = 0): Keyframe {
  return {
    transform: `translate3d(${point.x}px, ${point.y}px, 0) scale(${scale}) rotate(${rotate}deg)`,
  };
}

function buildPathFrames(
  from: Point,
  control: Point,
  to: Point,
  options?: { jitter?: number; startScale?: number; endScale?: number },
): Keyframe[] {
  const jitter = options?.jitter ?? 0;
  const startScale = options?.startScale ?? 1;
  const endScale = options?.endScale ?? 1;
  const steps = [0, 0.2, 0.42, 0.66, 0.84, 1];

  return steps.map((t, index) => {
    const point = pointOnCurve(from, control, to, t);
    const drift = jitter * (1 - t);
    const direction = index % 2 === 0 ? 1 : -1;
    const scale = startScale + (endScale - startScale) * t;

    return {
      ...frame(
        {
          x: point.x + drift * 0.35 * direction,
          y: point.y + drift * direction,
        },
        scale,
      ),
      offset: t,
    };
  });
}

export function playSaveTrail(
  source: HTMLElement | null | undefined,
  sourceRectSnapshot?: DOMRect,
) {
  if (!source || typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const target = document.querySelector<HTMLElement>("[data-saved-cafes-anchor]");
  if (!target) return;

  const sourceRect = sourceRectSnapshot ?? source.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();

  const start = centerOf(sourceRect);
  const end = centerOf(targetRect);

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const targetVisible =
    targetRect.width > 0 &&
    targetRect.height > 0 &&
    targetRect.bottom > 0 &&
    targetRect.right > 0 &&
    targetRect.top < viewportHeight &&
    targetRect.left < viewportWidth;

  if (!targetVisible) return;

  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  if (distance < 80) return;

  const isDark = document.documentElement.classList.contains("dark");
  const accent = isDark ? "#fbbf24" : "#b45309";
  const ember = isDark ? "#fcd34d" : "#d97706";

  // Bow the path upward so it reads as a deliberate arc rather than a
  // straight line jumping between distant UI regions.
  const control = {
    x: (start.x + end.x) / 2 + (end.x - start.x) * 0.16,
    y: (start.y + end.y) / 2 - Math.min(170, Math.max(48, distance * 0.24)),
  };

  const layer = document.createElement("div");
  layer.className = "kw-save-trail";
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText =
    "position:fixed;inset:0;z-index:90;pointer-events:none;overflow:hidden;";

  const flyer = document.createElement("div");
  flyer.style.cssText =
    "position:fixed;left:0;top:0;width:20px;height:20px;margin:-10px 0 0 -10px;color:" +
    accent +
    ";will-change:transform,opacity;filter:drop-shadow(0 2px 5px rgba(35,26,18,0.28));";
  flyer.innerHTML =
    '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">' +
    '<path fill="currentColor" stroke="currentColor" stroke-width="0.6" stroke-linejoin="round" ' +
    'd="M6.2 3.4h11.6a1.4 1.4 0 0 1 1.4 1.4v16.1l-7.2-4.5-7.2 4.5V4.8a1.4 1.4 0 0 1 1.4-1.4Z"/></svg>';

  layer.appendChild(flyer);

  const flyerFrames: Keyframe[] = [
    {
      ...frame(start, 0.55, -14),
      opacity: 0,
      offset: 0,
    },
    {
      ...frame(pointOnCurve(start, control, end, 0.12), 1.06, -6),
      opacity: 1,
      offset: 0.12,
    },
    {
      ...frame(pointOnCurve(start, control, end, 0.72), 1, 4),
      opacity: 0.96,
      offset: 0.72,
    },
    {
      ...frame(end, 0.42, 12),
      opacity: 0,
      offset: 1,
    },
  ];

  const animations: Animation[] = [];

  animations.push(
    flyer.animate(flyerFrames, {
      duration: FLIGHT_MS,
      easing: "cubic-bezier(0.3, 0.1, 0.24, 1)",
      fill: "both",
    }),
  );

  for (let index = 0; index < PARTICLES; index += 1) {
    const particle = document.createElement("span");
    const size = Math.max(2.5, 6.4 - index * 0.42);
    const delay = index * PARTICLE_STAGGER_MS;

    particle.style.cssText =
      "position:fixed;left:0;top:0;width:" +
      size +
      "px;height:" +
      size +
      "px;margin:" +
      -size / 2 +
      "px 0 0 " +
      -size / 2 +
      "px;border-radius:9999px;background:" +
      (index % 3 === 0 ? ember : accent) +
      ";opacity:0;will-change:transform,opacity;";

    layer.appendChild(particle);

    const pathFrames = buildPathFrames(start, control, end, {
      jitter: 5 + (index % 3) * 3,
      startScale: 1,
      endScale: 0.4,
    }).map((keyframe, frameIndex) => ({
      ...keyframe,
      opacity:
        frameIndex === 0
          ? 0
          : frameIndex === 1
            ? 0.85 - index * 0.05
            : frameIndex >= 4
              ? 0.32 - index * 0.02
              : 0.85 - index * 0.05,
    }));

    animations.push(
      particle.animate(pathFrames, {
        duration: PARTICLE_MS,
        delay,
        easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
        fill: "both",
      }),
    );
  }

  // A soft ring lands on the header shortlist to confirm the destination.
  const ring = document.createElement("span");
  const ringSize = 38;
  ring.style.cssText =
    "position:fixed;left:0;top:0;width:" +
    ringSize +
    "px;height:" +
    ringSize +
    "px;margin:" +
    -ringSize / 2 +
    "px 0 0 " +
    -ringSize / 2 +
    "px;border-radius:13px;border:2px solid " +
    accent +
    ";opacity:0;will-change:transform,opacity;";
  layer.appendChild(ring);

  animations.push(
    ring.animate(
      [
        { ...frame(end, 0.55), opacity: 0, offset: 0 },
        { ...frame(end, 0.92), opacity: 0.7, offset: 0.22 },
        { ...frame(end, 1.65), opacity: 0, offset: 1 },
      ],
      {
        duration: 460,
        delay: FLIGHT_MS - 80,
        easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
        fill: "both",
      },
    ),
  );

  document.body.appendChild(layer);

  const lifetime =
    FLIGHT_MS + PARTICLE_STAGGER_MS * (PARTICLES - 1) + PARTICLE_MS + 140;

  void Promise.allSettled(animations.map((animation) => animation.finished)).then(
    () => layer.remove(),
  );

  window.setTimeout(() => layer.remove(), lifetime + 400);
}
