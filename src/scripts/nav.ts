/**
 * Marks the nav link of the section crossing the reading line (about 40% down the viewport)
 * with aria-current. At the very bottom of the page the last section wins, so a short
 * Contact section can still become active.
 */
export function initSectionNav(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('a[data-nav-link]')];
  const sections = [...document.querySelectorAll<HTMLElement>('section[data-section]')];
  if (links.length === 0 || sections.length === 0) return;

  const visible = new Set<string>();
  let activeId: string | null = null;

  const setActive = (id: string): void => {
    if (id === activeId) return;
    activeId = id;
    for (const link of links) {
      if (link.dataset.navLink === id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  };

  const update = (): void => {
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    const last = sections.at(-1);
    if (atBottom && last) return setActive(last.id);
    const current = sections.find((section) => visible.has(section.id));
    if (current) setActive(current.id);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target.id);
        else visible.delete(entry.target.id);
      }
      update();
    },
    { rootMargin: '-40% 0px -59% 0px' },
  );
  for (const section of sections) observer.observe(section);

  let frame = 0;
  window.addEventListener(
    'scroll',
    () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    },
    { passive: true },
  );
}
