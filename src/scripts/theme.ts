import { THEME_FADE_MS, prefersReducedMotion } from './motion';

export type Theme = 'light' | 'dark';

declare global {
  interface DocumentEventMap {
    themechange: CustomEvent<Theme>;
  }
}

const STORAGE_KEY = 'theme';

export function currentTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function isTheme(value: string | undefined): value is Theme {
  return value === 'light' || value === 'dark';
}

function syncButtons(buttons: readonly HTMLButtonElement[], theme: Theme): void {
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset.themeOption === theme));
  }
}

let fadeTimer = 0;

/**
 * Crossfades colors by enabling color transitions on every element for one fade.
 * They are never on otherwise, so the initial theme (set before paint) never animates.
 */
function crossfade(): void {
  if (prefersReducedMotion()) return;
  const root = document.documentElement;
  root.classList.add('theme-fading');
  window.clearTimeout(fadeTimer);
  fadeTimer = window.setTimeout(() => root.classList.remove('theme-fading'), THEME_FADE_MS);
}

export function setTheme(theme: Theme): void {
  crossfade();
  document.documentElement.classList.toggle('dark', theme === 'dark');
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked (private mode); the choice then lasts for this page view only.
  }
  document.dispatchEvent(new CustomEvent<Theme>('themechange', { detail: theme }));
}

export function initThemeToggle(root: HTMLElement): void {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('button[data-theme-option]')];
  syncButtons(buttons, currentTheme());

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const next = button.dataset.themeOption;
      if (!isTheme(next) || next === currentTheme()) return;
      setTheme(next);
    });
  }

  document.addEventListener('themechange', (event) => syncButtons(buttons, event.detail));
}
