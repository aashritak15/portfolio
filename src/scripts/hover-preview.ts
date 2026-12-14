import { prefersReducedMotion } from './motion';

/** Offset of the preview's top-left corner from the cursor. */
const OFFSET = 20;
const WIDTH = 240;

/**
 * Spring for the follow motion: duration 0.5s, bounce 0.2, converted to physics.
 * stiffness = (2π / duration)²; damping = 2 · (1 − bounce) · √stiffness.
 */
const STIFFNESS = (2 * Math.PI / 0.5) ** 2;
const DAMPING = 2 * (1 - 0.2) * Math.sqrt(STIFFNESS);

interface Axis {
  pos: number;
  vel: number;
  target: number;
}

/**
 * Shows a small screenshot near the cursor while hovering a Work row that has one.
 * Desktop pointers only; with reduced motion it sits beside the list without following.
 */
export function initHoverPreview(list: HTMLElement, root: HTMLElement): void {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const card = root.querySelector<HTMLElement>('.work-preview-card');
  const img = root.querySelector<HTMLImageElement>('img');
  if (!card || !img) return;

  const x: Axis = { pos: 0, vel: 0, target: 0 };
  const y: Axis = { pos: 0, vel: 0, target: 0 };
  let frame = 0;
  let last = 0;
  let hoveredRow: HTMLElement | null = null;

  const apply = (): void => {
    root.style.transform = `translate3d(${x.pos}px, ${y.pos}px, 0)`;
  };

  const step = (axis: Axis, dt: number): void => {
    const accel = -STIFFNESS * (axis.pos - axis.target) - DAMPING * axis.vel;
    axis.vel += accel * dt;
    axis.pos += axis.vel * dt;
  };

  const settled = (axis: Axis): boolean => Math.abs(axis.pos - axis.target) < 0.1 && Math.abs(axis.vel) < 0.1;

  function tick(now: number): void {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    step(x, dt);
    step(y, dt);
    apply();
    frame = settled(x) && settled(y) ? 0 : requestAnimationFrame(tick);
  }

  function follow(clientX: number, clientY: number, snap: boolean): void {
    x.target = clientX + OFFSET;
    y.target = clientY + OFFSET;
    if (snap) {
      x.pos = x.target;
      y.pos = y.target;
      x.vel = y.vel = 0;
      apply();
      return;
    }
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  /** Reduced motion: fixed spot to the right of the list, aligned with the hovered row. */
  function placeBeside(row: HTMLElement): void {
    const listRect = list.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    x.pos = Math.min(listRect.right + 24, window.innerWidth - WIDTH - 16);
    y.pos = rowRect.top;
    apply();
  }

  for (const row of list.querySelectorAll<HTMLElement>('li[data-preview-src]')) {
    row.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      hoveredRow = row;
      img.src = row.dataset.previewSrc ?? '';
      if (prefersReducedMotion()) placeBeside(row);
      else follow(event.clientX, event.clientY, !card.hasAttribute('data-visible'));
      card.setAttribute('data-visible', '');
    });
    row.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'mouse' && !prefersReducedMotion()) follow(event.clientX, event.clientY, false);
    });
    row.addEventListener('pointerleave', () => {
      hoveredRow = null;
      card.removeAttribute('data-visible');
    });
  }

  window.addEventListener(
    'scroll',
    () => {
      if (hoveredRow && prefersReducedMotion()) placeBeside(hoveredRow);
    },
    { passive: true },
  );
}
