import type { Schedule } from '../../../../tables.ts';

const DAY = 24 * 60 * 60 * 1000;

const LOOK = 8;

const slotOn = (day: Date, time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    hours ?? 0,
    minutes ?? 0,
  ).getTime();
};

const slotsAround = (schedule: Schedule, at: number) => {
  const slots: Array<number> = [];
  for (let back = -LOOK; back <= LOOK; back++) {
    const day = new Date(at + back * DAY);
    if (schedule.days.includes(day.getDay()))
      slots.push(slotOn(day, schedule.time));
  }
  return [...new Set(slots)].sort((a, b) => a - b);
};

export const nextSlot = (schedule: Schedule, after: number): number | null =>
  slotsAround(schedule, after).find((slot) => slot > after) ?? null;

export const dueSlot = (
  schedule: Schedule,
  ranFor: number,
  now: number,
): number | null =>
  slotsAround(schedule, now)
    .filter((slot) => slot > ranFor && slot <= now)
    .at(-1) ?? null;

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6] as const;
