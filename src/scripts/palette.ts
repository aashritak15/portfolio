export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Palette {
  /** Bars outside the letters. */
  field: Rgb;
  /** Bars inside the letters, at rest. */
  letter: Rgb;
  /** Hover colors. */
  blues: readonly string[];
}

const BLUE_VARS = ['--wordmark-1', '--wordmark-2', '--wordmark-3', '--wordmark-4', '--wordmark-5'] as const;

export function parseHex(hex: string): Rgb {
  const clean = hex.trim().replace('#', '');
  const full = clean.length === 3 ? [...clean].map((c) => c + c).join('') : clean;
  const value = Number.parseInt(full, 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function mixRgb(from: Rgb, to: Rgb, t: number): Rgb {
  return {
    r: from.r + (to.r - from.r) * t,
    g: from.g + (to.g - from.g) * t,
    b: from.b + (to.b - from.b) * t,
  };
}

export function rgbToCss({ r, g, b }: Rgb): string {
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
}

/** Reads the current theme's wordmark colors from the CSS variables on <html>. */
export function readPalette(): Palette {
  const styles = getComputedStyle(document.documentElement);
  return {
    field: parseHex(styles.getPropertyValue('--wordmark-field')),
    letter: parseHex(styles.getPropertyValue('--wordmark-letter')),
    blues: BLUE_VARS.map((name) => styles.getPropertyValue(name).trim()),
  };
}
