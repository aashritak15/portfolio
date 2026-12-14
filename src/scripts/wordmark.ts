import { THEME_FADE_MS, easeCss, onReducedMotionChange, prefersReducedMotion } from './motion';
import { type Palette, type Rgb, mixRgb, readPalette, rgbToCss } from './palette';

/** Bar width and gap, in CSS px. */
const BAR = 2;
const PITCH = 4; // BAR + 2px gap
/** Each bar is split into segments this tall (CSS px) so the brush can light part of a bar. */
const SEGMENT = 4;
/** How long a fully lit segment takes to fade back. */
const FADE_MS = 600;
/** How much per-segment noise breaks up the brush edge (0 = clean circle). */
const EDGE_NOISE = 0.55;
/** Extra canvas height above and below the line box, as a fraction of font size, so glyphs never clip. */
const BLEED_EM = 0.1;

/** Deterministic 0–1 noise per index. */
function hash(i: number): number {
  let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** Slow start, slow end: segments hold their blue briefly, then ease back. */
function heatToAlpha(heat: number): number {
  return heat * heat * (3 - 2 * heat);
}

/** Brush radius in CSS px, scaled to the wordmark width. */
function brushRadius(width: number): number {
  return Math.max(28, Math.min(56, width * 0.035));
}

function make2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  return ctx;
}

export function initWordmark(heading: HTMLElement, canvas: HTMLCanvasElement): void {
  const ctx = make2d(canvas);
  const mask = document.createElement('canvas'); // the name as an alpha mask
  const maskCtx = make2d(mask);
  const base = document.createElement('canvas'); // resting bars: field + letters
  const baseCtx = make2d(base);
  const layer = document.createElement('canvas'); // scratch layer, clipped to the mask
  const layerCtx = make2d(layer);

  let reduced = prefersReducedMotion();
  let palette: Palette = readPalette();
  let field: Rgb = palette.field;
  let letter: Rgb = palette.letter;

  // Grid state, rebuilt on resize and font load.
  let dpr = 1;
  let radius = 40;
  let cols = 0;
  let rows = 0;
  let inside = new Uint8Array(0);
  let heat = new Float32Array(0);
  let noise = new Float32Array(0);
  let activeFlag = new Uint8Array(0);
  let active: number[] = [];
  let barColor = new Uint8Array(0);
  let barActive = new Uint16Array(0);
  let built = false;

  // Animation state.
  let frame = 0;
  let lastTime = 0;
  let fade: { field: Rgb; letter: Rgb; start: number } | null = null;
  let lastPoint: { x: number; y: number } | null = null;

  /** Device-pixel rect of bar `col`, crisp at any DPR. */
  const barX = (col: number): number => Math.round(col * PITCH * dpr);
  const barW = (): number => Math.max(1, Math.round(BAR * dpr));

  /** Fills every bar in `color` on `target`. */
  function fillBars(target: CanvasRenderingContext2D, color: string): void {
    target.fillStyle = color;
    const w = barW();
    for (let c = 0; c < cols; c++) target.fillRect(barX(c), 0, w, target.canvas.height);
  }

  /** Clips `layer` to the letters and composites it onto `target`. */
  function compositeLetters(target: CanvasRenderingContext2D): void {
    layerCtx.globalCompositeOperation = 'destination-in';
    layerCtx.drawImage(mask, 0, 0);
    layerCtx.globalCompositeOperation = 'source-over';
    target.drawImage(layer, 0, 0);
  }

  function renderBase(): void {
    const { width: w, height: h } = base;
    baseCtx.clearRect(0, 0, w, h);
    fillBars(baseCtx, rgbToCss(field));
    layerCtx.clearRect(0, 0, w, h);
    fillBars(layerCtx, rgbToCss(letter));
    compositeLetters(baseCtx);
  }

  function build(): void {
    const styles = getComputedStyle(heading);
    const fontSize = Number.parseFloat(styles.fontSize);
    const bleed = Math.ceil(fontSize * BLEED_EM);
    const cssW = heading.clientWidth;
    const lineH = heading.clientHeight;
    const cssH = lineH + bleed * 2;
    if (cssW === 0 || lineH === 0) return;

    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(cssW * dpr);
    const h = Math.round(cssH * dpr);
    for (const c of [canvas, mask, base, layer]) {
      c.width = w;
      c.height = h;
    }
    canvas.style.top = `${-bleed}px`;
    canvas.style.height = `${cssH}px`;

    // Draw the name exactly where the DOM text sits.
    maskCtx.clearRect(0, 0, w, h);
    maskCtx.font = `${styles.fontWeight} ${fontSize * dpr}px ${styles.fontFamily}`;
    if ('letterSpacing' in maskCtx) {
      maskCtx.letterSpacing = `${(Number.parseFloat(styles.letterSpacing) || 0) * dpr}px`;
    }
    maskCtx.textBaseline = 'alphabetic';
    maskCtx.fillStyle = '#000';
    const text = heading.textContent?.trim() ?? '';
    const metrics = maskCtx.measureText(text);
    const ascent = metrics.fontBoundingBoxAscent;
    const descent = metrics.fontBoundingBoxDescent;
    maskCtx.fillText(text, 0, bleed * dpr + (lineH * dpr - (ascent + descent)) / 2 + ascent);

    // Segment grid: one column per bar. Downscaling the mask gives each segment's coverage.
    radius = brushRadius(cssW);
    cols = Math.ceil(cssW / PITCH);
    rows = Math.ceil(cssH / SEGMENT);
    const sample = document.createElement('canvas');
    sample.width = cols;
    sample.height = rows;
    const sampleCtx = sample.getContext('2d', { willReadFrequently: true });
    if (!sampleCtx) return;
    sampleCtx.drawImage(mask, 0, 0, cols * PITCH * dpr, rows * SEGMENT * dpr, 0, 0, cols, rows);
    const coverage = sampleCtx.getImageData(0, 0, cols, rows).data;

    const count = cols * rows;
    inside = new Uint8Array(count);
    heat = new Float32Array(count);
    noise = new Float32Array(count);
    activeFlag = new Uint8Array(count);
    active = [];
    for (let i = 0; i < count; i++) {
      inside[i] = (coverage[i * 4 + 3] ?? 0) > 16 ? 1 : 0;
      noise[i] = hash(i);
    }
    barColor = new Uint8Array(cols);
    barActive = new Uint16Array(cols);
    for (let c = 0; c < cols; c++) barColor[c] = Math.floor(hash(c + 7919) * 5);

    renderBase();
    built = true;
    heading.dataset.enhanced = '';
    draw();
  }

  function fillSegment(i: number): void {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const y = Math.round(row * SEGMENT * dpr);
    const yEnd = Math.round((row + 1) * SEGMENT * dpr);
    layerCtx.fillRect(barX(col), y, barW(), yEnd - y);
  }

  function blueFor(col: number): string {
    return palette.blues[barColor[col] ?? 0] ?? palette.blues[0] ?? '#9ab0c6';
  }

  function draw(): void {
    if (!built) return;
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(base, 0, 0);

    layerCtx.clearRect(0, 0, w, h);
    if (reduced) {
      // Static colored version: every letter bar in its own dusty blue.
      for (let c = 0; c < cols; c++) {
        layerCtx.fillStyle = blueFor(c);
        layerCtx.fillRect(barX(c), 0, barW(), h);
      }
    } else {
      if (active.length === 0) return;
      for (const i of active) {
        layerCtx.globalAlpha = heatToAlpha(heat[i] ?? 0);
        layerCtx.fillStyle = blueFor(i % cols);
        fillSegment(i);
      }
      layerCtx.globalAlpha = 1;
    }
    compositeLetters(ctx);
  }

  function deactivate(i: number): void {
    heat[i] = 0;
    activeFlag[i] = 0;
    const col = i % cols;
    barActive[col] = Math.max(0, (barActive[col] ?? 1) - 1);
  }

  function tick(now: number): void {
    const dt = Math.min(now - lastTime, 50);
    lastTime = now;

    if (active.length > 0) {
      const decay = dt / FADE_MS;
      const next: number[] = [];
      for (const i of active) {
        const value = (heat[i] ?? 0) - decay;
        if (value > 0) {
          heat[i] = value;
          next.push(i);
        } else {
          deactivate(i);
        }
      }
      active = next;
    }

    if (fade) {
      const t = Math.min(1, (now - fade.start) / THEME_FADE_MS);
      const eased = easeCss(t);
      field = mixRgb(fade.field, palette.field, eased);
      letter = mixRgb(fade.letter, palette.letter, eased);
      renderBase();
      if (t >= 1) fade = null;
    }

    draw();
    frame = active.length > 0 || fade ? requestAnimationFrame(tick) : 0;
  }

  function start(): void {
    if (frame) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  /** Lights segments around (x, y) in CSS px. Noise per segment scatters the brush edge. */
  function stamp(x: number, y: number): void {
    const c0 = Math.max(0, Math.floor((x - radius) / PITCH));
    const c1 = Math.min(cols - 1, Math.floor((x + radius) / PITCH));
    const r0 = Math.max(0, Math.floor((y - radius) / SEGMENT));
    const r1 = Math.min(rows - 1, Math.floor((y + radius) / SEGMENT));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = r * cols + c;
        if (!inside[i]) continue;
        const d = Math.hypot((c + 0.25) * PITCH - x, (r + 0.5) * SEGMENT - y) / radius;
        const edge = d + ((noise[i] ?? 0) - 0.5) * EDGE_NOISE;
        if (edge >= 0.85) continue;
        const value = Math.min(1, (0.85 - edge) * 4);
        if (value > (heat[i] ?? 0)) heat[i] = value;
        if (!activeFlag[i]) {
          activeFlag[i] = 1;
          active.push(i);
          // A bar that wasn't lit picks a fresh random blue.
          if ((barActive[c] ?? 0) === 0) barColor[c] = Math.floor(Math.random() * 5);
          barActive[c] = (barActive[c] ?? 0) + 1;
        }
      }
    }
  }

  /** Stamps along the path since the last event, so fast strokes leave no gaps. */
  function paintTo(x: number, y: number): void {
    if (!built || reduced) return;
    const from = lastPoint ?? { x, y };
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / (radius / 3)));
    for (let s = 1; s <= steps; s++) {
      stamp(from.x + ((x - from.x) * s) / steps, from.y + ((y - from.y) * s) / steps);
    }
    lastPoint = { x, y };
    start();
  }

  canvas.addEventListener('pointerdown', (event) => {
    lastPoint = null;
    paintTo(event.offsetX, event.offsetY);
  });
  canvas.addEventListener('pointermove', (event) => paintTo(event.offsetX, event.offsetY));
  for (const type of ['pointerleave', 'pointercancel', 'pointerup'] as const) {
    canvas.addEventListener(type, (event) => {
      if (type !== 'pointerup' || event.pointerType !== 'mouse') lastPoint = null;
    });
  }

  document.addEventListener('themechange', () => {
    const from = { field, letter };
    palette = readPalette();
    if (!built || reduced) {
      field = palette.field;
      letter = palette.letter;
      renderBase();
      draw();
      return;
    }
    fade = { ...from, start: performance.now() };
    start();
  });

  onReducedMotionChange((value) => {
    reduced = value;
    for (const i of active) deactivate(i);
    active = [];
    draw();
  });

  // Rebuild on size changes and once the wordmark font arrives (it loads asynchronously).
  let pending = 0;
  const schedule = (): void => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(build);
  };
  new ResizeObserver(schedule).observe(heading);
  document.fonts.addEventListener('loadingdone', schedule);
  void document.fonts.ready.then(schedule);
}
