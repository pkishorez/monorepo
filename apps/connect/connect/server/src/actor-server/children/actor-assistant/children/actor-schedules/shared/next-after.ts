import {
  momentAt,
  WEEKDAYS,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { When } from '@kestack/connect-contracts/connect-server/for-connect-ui';

const A_WEEK = 7;

export const PASSED = 'That time has passed. Choose another.';

const onceAt = (day: string, time: string) => {
  const at = momentAt(day, time);
  return at.getDate() === Number(day.slice(-2)) ? at.getTime() : Number.NaN;
};

export const nextAfter = (when: When, after: number): number | null => {
  if (when._tag === 'Once') {
    const at = onceAt(when.day, when.time);
    return at > after ? at : null;
  }
  const [hour = 0, minute = 0] = when.time.split(':').map(Number);
  const now = new Date(after);
  for (let ahead = 0; ahead <= A_WEEK; ahead += 1) {
    const at = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + ahead,
      hour,
      minute,
    );
    const weekday = WEEKDAYS[(at.getDay() + 6) % A_WEEK];
    if (
      at.getTime() > after &&
      weekday !== undefined &&
      when.days.includes(weekday)
    )
      return at.getTime();
  }
  return null;
};
