/*
 * A moment, as epoch milliseconds, read and written as the device's own
 * day and time: what the calendar shows and the time input holds.
 */

const pad = (value: number, width = 2) => String(value).padStart(width, '0');

/** The day a moment falls on here, as an ISO date: `2026-12-08`. */
export const dayOf = (at: number) => {
  const date = new Date(at);
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** The month a moment falls in here: `2026-12`. */
export const monthOf = (at: number) => dayOf(at).slice(0, 7);

/** The time of day a moment is here, on a 24-hour clock: `09:30`. */
export const timeOf = (at: number) => {
  const date = new Date(at);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** The moment a day and a time of day are here. */
export const atOf = (day: string, time: string) => {
  const [year, month, date] = day.split('-').map(Number) as [
    number,
    number,
    number,
  ];
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return new Date(year, month - 1, date, hours, minutes).getTime();
};

/** A moment kept between the earliest and latest it may be. */
export const clamp = (at: number, min: number, max: number) =>
  Math.min(Math.max(at, min), max);

/** The first whole minute at or after a moment. */
export const ceilMinute = (at: number) => Math.ceil(at / 60_000) * 60_000;

/** The last whole minute at or before a moment. */
export const floorMinute = (at: number) => Math.floor(at / 60_000) * 60_000;

/** A moment as the device writes it: "Tue, 8 Dec 2026, 09:30". */
export const writtenOf = (at: number, locale?: string) =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(at);

/** The device's time zone, by its name at a moment: "Central European Standard Time". */
export const zoneOf = (at: number, locale?: string) =>
  new Intl.DateTimeFormat(locale, { timeZoneName: 'long' })
    .formatToParts(at)
    .find((part) => part.type === 'timeZoneName')?.value ?? '';
