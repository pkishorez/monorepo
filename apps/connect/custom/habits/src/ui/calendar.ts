import { useEffect, useState } from 'react';
import { dayOf } from '../habits/days.ts';

const dateOf = (day: string) => new Date(`${day}T00:00:00Z`);

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' });

const WEEKDAY = format({ weekday: 'narrow' });

const WEEKDAY_SHORT = format({ weekday: 'short' });

const MONTH = format({ month: 'short' });

const LONG = format({ weekday: 'long', day: 'numeric', month: 'long' });

export const weekdayLetter = (day: string) => WEEKDAY.format(dateOf(day));

export const weekdayName = (day: string) => WEEKDAY_SHORT.format(dateOf(day));

export const monthName = (day: string) => MONTH.format(dateOf(day));

export const longDate = (day: string) => LONG.format(dateOf(day));

export const dateNumber = (day: string) => Number(day.slice(8));

export const inARow = (streak: number) =>
  streak === 1 ? '1 day in a row' : `${streak} days in a row`;

export const daysCount = (count: number) =>
  count === 1 ? '1 day' : `${count} days`;

const untilTomorrow = (now: Date) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() -
  now.getTime();

export function useToday(): string {
  const [today, setToday] = useState(() => dayOf(new Date()));
  useEffect(() => {
    const look = () => setToday(dayOf(new Date()));
    const timer = setTimeout(look, untilTomorrow(new Date()) + 1_000);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, [today]);
  return today;
}
