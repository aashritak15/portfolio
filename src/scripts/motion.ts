const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
  return window.matchMedia(REDUCED_QUERY).matches;
}

export function onReducedMotionChange(callback: (reduced: boolean) => void): void {
  window.matchMedia(REDUCED_QUERY).addEventListener('change', (event) => callback(event.matches));
}

/** Must match the CSS theme crossfade (`html.theme-fading` in global.css). */
export const THEME_FADE_MS = 300;

/**
 * Cubic-bezier timing function, same definition as CSS. Used so canvas colors can follow
 * the exact curve the CSS crossfade uses.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number): number => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number): number => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number): number => (3 * ax * t + 2 * bx) * t + cx;

  return (x: number): number => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(t) - x;
      const slope = slopeX(t);
      if (Math.abs(err) < 1e-5 || Math.abs(slope) < 1e-6) break;
      t -= err / slope;
    }
    return sampleY(Math.min(1, Math.max(0, t)));
  };
}

/** The CSS `ease` keyword. */
export const easeCss = cubicBezier(0.25, 0.1, 0.25, 1);
