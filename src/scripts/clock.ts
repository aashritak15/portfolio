const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', // handles PST/PDT automatically
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

/** Writes Pacific Time into `el` every second, aligned to the start of each second. */
export function startClock(el: HTMLTimeElement): void {
  const tick = (): void => {
    const now = new Date();
    el.textContent = formatter.format(now);
    el.dateTime = now.toISOString();
    window.setTimeout(tick, 1000 - now.getMilliseconds());
  };
  tick();
}
