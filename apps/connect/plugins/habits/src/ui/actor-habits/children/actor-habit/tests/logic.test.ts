import { describe, expect, it } from 'vitest';
import type { Habit } from '@kestack/connect-plugin-habits/api';
import { updates as screenUpdates } from '../logic/index.ts';
import { heatmapOf, numbersOf } from '../logic/shared/index.ts';

const TODAY = '2026-12-03';

const read: Habit = {
  id: 'read',
  name: 'Read',
  createdAt: 1,
  days: ['2026-11-30', '2026-12-01', '2026-12-02'],
};

const screen = (habit: Habit | null, editing: string | null = null) =>
  ({
    model: { id: 'read', editing },
    props: { habit, today: TODAY },
    at: 0,
  }) as any;

describe('one habit’s page', () => {
  it('counts its current and longest streaks and its days', () => {
    const habit = {
      ...read,
      days: [
        '2026-11-01',
        '2026-11-02',
        '2026-11-03',
        '2026-11-04',
        ...read.days,
      ],
    };
    expect(numbersOf(habit, TODAY)).toEqual([
      { label: 'Current streak', value: 3 },
      { label: 'Longest streak', value: 4 },
      { label: 'Total days', value: 7 },
    ]);
  });

  it('lays out twelve weeks, naming each month where it starts', () => {
    const { weeks, months, count } = heatmapOf(
      { ...read, days: ['2026-01-01', ...read.days] },
      TODAY,
    );
    expect(weeks).toHaveLength(12);
    expect(weeks[0]![0]).toBe('2026-09-14');
    expect(months.filter((month) => month !== null)).toHaveLength(3);
    expect(months[0]).toBeNull();
    expect(count).toBe(3);
  });

  it('saves only a name that changed, and hands it up to the root, closing the editor either way', () => {
    const save = { _tag: 'RenameAsked' } as const;
    expect(screenUpdates.RenameAsked!(save, screen(read, ' Read '))).toEqual({
      model: { editing: null },
    });
    expect(screenUpdates.RenameAsked!(save, screen(read, '  '))).toEqual({
      model: { editing: null },
    });
    expect(
      screenUpdates.RenameAsked!(save, screen(read, ' Read more ')),
    ).toEqual({
      model: { editing: null },
      emit: { _tag: 'Renamed', id: 'read', name: 'Read more' },
    });
  });

  it('tells the root to delete it only once the person is sure', () => {
    const answered = (sure: boolean) =>
      screenUpdates.RemoveAnswered!(
        { _tag: 'RemoveAnswered', name: 'Read', sure },
        screen(read),
      );
    expect(answered(false)).toEqual({});
    expect(answered(true)).toEqual({
      emit: { _tag: 'RemoveConfirmed', id: 'read', name: 'Read' },
    });
  });
});
