const SHAPE = /^\d{4}-\d{2}-\d{2}$/;

const DAY_MS = 86_400_000;

const twoDigits = (value: number) => String(value).padStart(2, '0');

const timeOf = (day: string): number => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  const at = new Date(0);
  at.setUTCFullYear(year, month - 1, date);
  return at.getTime();
};

const dayAt = (time: number): string => {
  const at = new Date(time);
  return `${String(at.getUTCFullYear()).padStart(4, '0')}-${twoDigits(at.getUTCMonth() + 1)}-${twoDigits(at.getUTCDate())}`;
};

export const isDay = (text: string): boolean =>
  SHAPE.test(text) && dayAt(timeOf(text)) === text;

export const dayOf = (date: Date): string =>
  `${String(date.getFullYear()).padStart(4, '0')}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

export const addDays = (day: string, count: number): string =>
  dayAt(timeOf(day) + count * DAY_MS);

export const weekdayOf = (day: string): number =>
  (new Date(timeOf(day)).getUTCDay() + 6) % 7;

export const lastDays = (end: string, count: number): ReadonlyArray<string> =>
  Array.from({ length: Math.max(0, count) }, (_, index) =>
    addDays(end, index - count + 1),
  );

export const weeksEnding = (
  end: string,
  count: number,
): ReadonlyArray<ReadonlyArray<string>> => {
  const monday = addDays(end, -weekdayOf(end) - 7 * (count - 1));
  return Array.from({ length: Math.max(0, count) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(monday, week * 7 + day)),
  );
};

export const doneIn = (
  days: ReadonlyArray<string>,
  end: string,
  count: number,
): ReadonlyArray<string> => {
  const first = addDays(end, 1 - count);
  return [...new Set(days)].filter((day) => day >= first && day <= end).sort();
};

export const currentStreak = (
  days: ReadonlyArray<string>,
  asOf: string,
): number => {
  const done = new Set(days);
  let day = done.has(asOf) ? asOf : addDays(asOf, -1);
  let streak = 0;
  while (done.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
};

export const longestStreak = (days: ReadonlyArray<string>): number => {
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of [...new Set(days)].sort()) {
    run = previous !== null && addDays(previous, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  return longest;
};
