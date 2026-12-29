import { describe, expect, it } from 'vitest';
import { WEEKDAYS } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { nextAfter } from '../index.ts';

const at = (day: string, time: string) =>
  new Date(`${day}T${time}:00`).getTime();

const WEDNESDAY = '2026-01-07';

const once = (day: string, time: string) =>
  ({ _tag: 'Once', day, time }) as const;

describe('Once', () => {
  it('comes at its moment, and never after it', () => {
    const when = once(WEDNESDAY, '09:00');
    expect(nextAfter(when, at(WEDNESDAY, '08:59'))).toBe(
      at(WEDNESDAY, '09:00'),
    );
    expect(nextAfter(when, at(WEDNESDAY, '09:00'))).toBeNull();
  });

  it('never comes on a day there is not', () => {
    expect(nextAfter(once('2026-02-31', '09:00'), 0)).toBeNull();
  });
});

describe('Weekly', () => {
  const next = (days: ReadonlyArray<(typeof WEEKDAYS)[number]>, time: string) =>
    nextAfter({ _tag: 'Weekly', days, time: '09:00' }, at(WEDNESDAY, time));

  it('comes later today, else on its next day', () => {
    expect(next(['Wednesday'], '08:00')).toBe(at(WEDNESDAY, '09:00'));
    expect(next(['Wednesday'], '09:00')).toBe(at('2026-01-14', '09:00'));
    expect(next(['Monday', 'Friday'], '08:00')).toBe(at('2026-01-09', '09:00'));
    expect(next(['Sunday'], '08:00')).toBe(at('2026-01-11', '09:00'));
    expect(next(WEEKDAYS, '10:00')).toBe(at('2026-01-08', '09:00'));
  });

  it('keeps its time on the clock when the clocks change', () => {
    for (const day of [
      '2026-03-07',
      '2026-03-28',
      '2026-10-24',
      '2026-10-31',
    ]) {
      const found = nextAfter(
        { _tag: 'Weekly', days: WEEKDAYS, time: '09:00' },
        at(day, '10:00'),
      );
      expect(new Date(found ?? 0).getHours()).toBe(9);
    }
  });
});
