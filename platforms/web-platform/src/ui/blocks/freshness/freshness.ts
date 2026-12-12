const NBSP = ' ';
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const startOfDay = (at: number) => {
  const day = new Date(at);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
};

/** `at` relative to `now`, both in ms since the epoch. */
export function freshness(at: number, now: number = Date.now()): string {
  const ago = Math.max(0, now - at);
  if (ago < MINUTE) return 'just now';
  if (ago < HOUR) return `${Math.floor(ago / MINUTE)}${NBSP}min ago`;
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY);
  if (ago < 12 * HOUR || days === 0)
    return `${Math.floor(ago / HOUR)}${NBSP}h ago`;
  if (days === 1) return 'yesterday';
  if (days < 7)
    return new Date(at).toLocaleDateString('en-GB', { weekday: 'short' });
  return new Date(at)
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    .replace(' ', NBSP);
}
