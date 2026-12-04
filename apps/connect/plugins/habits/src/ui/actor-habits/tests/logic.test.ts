import { describe, expect, it } from 'vitest';
import type { Habit } from '@kestack/connect-plugin-habits/api';
import { updates } from '../logic/index.ts';
import {
  daysCount,
  dateNumber,
  habitPropsOf,
  inARow,
  openIds,
  readyOf,
} from '../logic/shared/index.ts';

const TODAY = '2026-12-03';

const read: Habit = {
  id: 'read',
  name: 'Read',
  createdAt: 1,
  days: ['2026-11-30', '2026-12-01', '2026-12-02'],
};

describe('how a day and a streak are said', () => {
  it('counts days and days in a row in words', () => {
    expect(inARow(1)).toBe('1 day in a row');
    expect(inARow(7)).toBe('7 days in a row');
    expect(daysCount(1)).toBe('1 day');
    expect(daysCount(0)).toBe('0 days');
    expect(dateNumber('2026-12-03')).toBe(3);
  });
});

describe('which habit the root shows', () => {
  const root = (
    page?: object,
    watched: unknown = null,
    today: string | null = TODAY,
    renaming: Record<string, string> = {},
  ) =>
    ({
      props: { route: { page } },
      model: { renaming },
      data: { watched: { value: watched }, today: { value: today } },
    }) as any;

  it('opens the habit the route names, and none on the list', () => {
    expect(openIds(root({ _tag: 'Habit', id: 'read' }))).toEqual(['read']);
    expect(openIds(root())).toEqual([]);
  });

  it('waits for the habits and the day before it shows either', () => {
    const heard = { _tag: 'Heard', habits: [read], count: 1 };
    expect(readyOf(root())).toBe(false);
    expect(readyOf(root(undefined, heard, null))).toBe(false);
    expect(readyOf(root(undefined, heard))).toBe(true);
  });

  it('hands the open habit down, or null once it is gone', () => {
    const heard = { _tag: 'Heard', habits: [read], count: 1 };
    expect(habitPropsOf(root(undefined, heard), 'read').habit).toBe(read);
    expect(habitPropsOf(root(undefined, heard), 'gone').habit).toBeNull();
  });

  it('shows a new name until its own call ends', () => {
    const heard = { _tag: 'Heard', habits: [read], count: 1 };
    const asked = updates.RenameAsked!(
      { _tag: 'RenameAsked', id: 'read', name: 'Read more' },
      root(undefined, heard),
    );
    expect(asked).toEqual({
      model: { renaming: { read: 'Read more' } },
      command: { name: 'rename', args: { id: 'read', name: 'Read more' } },
    });
    const renaming = root(undefined, heard, TODAY, { read: 'Read more' });
    expect(habitPropsOf(renaming, 'read').habit?.name).toBe('Read more');
    expect(
      updates.RenameEnded!({ _tag: 'RenameEnded', id: 'read' }, renaming),
    ).toEqual({ model: { renaming: {} } });
  });
});
