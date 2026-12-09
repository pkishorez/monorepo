export const DAY = 24 * 60 * 60 * 1000;

const MOST_YEARS = 50;

export const isOpen = (opensAt: number, now: number) => now >= opensAt;

export const monthsFrom = (at: number, months: number) => {
  const later = new Date(at);
  later.setMonth(later.getMonth() + months);
  return later.getTime();
};

export const yearsFrom = (at: number, years: number) =>
  monthsFrom(at, years * 12);

export const latestOpening = (now: number) => yearsFrom(now, MOST_YEARS);
