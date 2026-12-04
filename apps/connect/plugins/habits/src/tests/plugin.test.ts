import { describe, expect, it } from 'vitest';
import {
  addDays,
  currentStreak,
  dayOf,
  doneIn,
  isDay,
  lastDays,
  longestStreak,
  weekdayOf,
  weeksEnding,
} from '../contract/index.ts';

describe('a day', () => {
  it('is a real date on the calendar, written YYYY-MM-DD', () => {
    expect(isDay('2026-12-03')).toBe(true);
    expect(isDay('2024-02-29')).toBe(true);
    expect(isDay('2025-02-29')).toBe(false);
    expect(isDay('2026-04-31')).toBe(false);
    expect(isDay('2026-13-01')).toBe(false);
    expect(isDay('2026-1-01')).toBe(false);
    expect(isDay('today')).toBe(false);
  });

  it('moves across the ends of months and years, and through leap days', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2025-02-28', 1)).toBe('2025-03-01');
    expect(addDays('2026-03-01', -365)).toBe('2025-03-01');
  });

  it('keeps whole days over a change of the clocks, wherever the device is', () => {
    const zone = process.env.TZ;
    try {
      for (const where of [
        'America/New_York',
        'Europe/Berlin',
        'Australia/Lord_Howe',
      ]) {
        process.env.TZ = where;
        expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
        expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
        expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
        expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
        expect(addDays('2026-11-02', -1)).toBe('2026-11-01');
        expect(lastDays('2026-03-30', 3)).toEqual([
          '2026-03-28',
          '2026-03-29',
          '2026-03-30',
        ]);
        expect(weekdayOf('2026-03-29')).toBe(6);
        expect(dayOf(new Date(2026, 2, 29, 0, 0))).toBe('2026-03-29');
      }
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });

  it('is the date where the device is, not in UTC', () => {
    expect(dayOf(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01');
    expect(dayOf(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('knows its weekday, Monday first', () => {
    expect(weekdayOf('2026-11-30')).toBe(0);
    expect(weekdayOf('2026-12-03')).toBe(3);
    expect(weekdayOf('2026-12-06')).toBe(6);
  });
});

describe('the last days', () => {
  it('end on the day given, oldest first', () => {
    expect(lastDays('2027-01-02', 4)).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(lastDays('2026-03-01', 2)).toEqual(['2026-02-28', '2026-03-01']);
    expect(lastDays('2026-12-03', 0)).toEqual([]);
  });

  it('are the days done within them, once each and in order', () => {
    const days = ['2026-11-01', '2026-11-30', '2026-11-04', '2026-11-30'];
    expect(doneIn(days, '2026-11-30', 27)).toEqual([
      '2026-11-04',
      '2026-11-30',
    ]);
    expect(doneIn(days, '2026-11-29', 30)).toEqual([
      '2026-11-01',
      '2026-11-04',
    ]);
    expect(doneIn(['2026-12-04'], '2026-12-03', 30)).toEqual([]);
  });

  it('lay out as whole weeks, Monday to Sunday, the last holding the day', () => {
    const weeks = weeksEnding('2026-12-03', 2);
    expect(weeks).toEqual([
      [
        '2026-11-23',
        '2026-11-24',
        '2026-11-25',
        '2026-11-26',
        '2026-11-27',
        '2026-11-28',
        '2026-11-29',
      ],
      [
        '2026-11-30',
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
        '2026-12-06',
      ],
    ]);
    expect(weeksEnding('2027-01-03', 12)).toHaveLength(12);
    expect(weeksEnding('2027-01-03', 12).at(-1)?.at(-1)).toBe('2027-01-03');
  });
});

describe('a streak', () => {
  const run = ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'];

  it('counts back from the day when it is done', () => {
    expect(currentStreak(run, '2027-01-01')).toBe(4);
  });

  it('counts back from the day before while the day is not done yet', () => {
    expect(currentStreak(run, '2027-01-02')).toBe(4);
  });

  it('is broken by a day missed before the one given', () => {
    expect(currentStreak(run, '2027-01-03')).toBe(0);
    expect(currentStreak(['2026-12-01', '2026-12-03'], '2026-12-03')).toBe(1);
    expect(currentStreak([], '2026-12-03')).toBe(0);
  });

  it('runs across the end of February', () => {
    expect(
      currentStreak(['2024-02-28', '2024-02-29', '2024-03-01'], '2024-03-01'),
    ).toBe(3);
    expect(currentStreak(['2025-02-28', '2025-03-01'], '2025-03-01')).toBe(2);
  });

  it('at its longest is the longest run of days in a row, in any order', () => {
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(['2026-12-03'])).toBe(1);
    expect(
      longestStreak([
        '2027-01-01',
        '2026-11-01',
        '2026-12-31',
        '2026-11-02',
        '2026-12-30',
        '2026-12-31',
      ]),
    ).toBe(3);
  });
});
