import { describe, expect, it } from 'vitest';
import type { Habit } from '@kestack/connect-plugin-habits/api';
import { updates as listUpdates } from '../logic/index.ts';
import { captionOf, cheerOf, isDone } from '../logic/shared/index.ts';

const TODAY = '2026-12-03';

const read: Habit = {
  id: 'read',
  name: 'Read',
  createdAt: 1,
  days: ['2026-11-30', '2026-12-01', '2026-12-02'],
};

type Flip = { done: boolean; settled: boolean; count: number };

const list = (
  flips: Record<string, Flip> = {},
  habits: ReadonlyArray<Habit> = [read],
  count = 1,
) =>
  ({
    model: { draft: '', flips },
    props: { habits, count, today: TODAY },
    at: 0,
  }) as any;

describe('a tick on the list', () => {
  it('shows a press at once, before the Computer has it', () => {
    const pressed = list({
      'read/2026-12-03': { done: true, settled: false, count: 1 },
    });
    expect(isDone(pressed, read, TODAY)).toBe(true);
    expect(captionOf(pressed, read)).toBe('4 days in a row');
  });

  it('says today is still to do while the streak runs to yesterday', () => {
    expect(captionOf(list(), read)).toBe('3 days in a row, today still to do');
    expect(
      captionOf(list({}, [{ ...read, days: [] }]), { ...read, days: [] }),
    ).toBe('No streak yet');
  });

  it('keeps a saved press only until the next list is heard', () => {
    const settled = {
      'read/2026-12-03': { done: true, settled: true, count: 1 },
    };
    expect(isDone(list(settled, [read], 1), read, TODAY)).toBe(true);
    expect(isDone(list(settled, [read], 2), read, TODAY)).toBe(false);
  });

  it('takes no second press on a day still being saved', () => {
    const pressed = list({
      'read/2026-12-03': { done: true, settled: false, count: 1 },
    });
    expect(
      listUpdates.DayToggled!(
        { _tag: 'DayToggled', id: 'read', day: TODAY },
        pressed,
      ),
    ).toEqual({});
  });

  it('marks the day the other way, with the habit’s name and today', () => {
    const next = listUpdates.DayToggled!(
      { _tag: 'DayToggled', id: 'read', day: '2026-12-01' },
      list(),
    );
    expect(next.model?.flips).toEqual({
      'read/2026-12-01': { done: false, settled: false, count: 1 },
    });
    expect(next.command).toMatchObject({
      args: {
        id: 'read',
        name: 'Read',
        day: '2026-12-01',
        done: false,
        today: TODAY,
      },
    });
  });

  it('turns a press back when the Computer refuses it', () => {
    const pressed = list({
      'read/2026-12-03': { done: true, settled: false, count: 1 },
    });
    const next = listUpdates.MarkEnded!(
      { _tag: 'MarkEnded', id: 'read', day: TODAY, done: true, marked: false },
      pressed,
    );
    expect(next.model?.flips).toEqual({});
  });

  it('keeps a saved press shown until the list holds it', () => {
    const pressed = list({
      'read/2026-12-03': { done: true, settled: false, count: 1 },
    });
    const ended = {
      _tag: 'MarkEnded',
      id: 'read',
      day: TODAY,
      done: true,
      marked: true,
    } as const;
    expect(listUpdates.MarkEnded!(ended, pressed).model?.flips).toEqual({
      'read/2026-12-03': { done: true, settled: true, count: 1 },
    });
    const holding = list(
      { 'read/2026-12-03': { done: true, settled: false, count: 1 } },
      [{ ...read, days: [...read.days, TODAY] }],
    );
    expect(listUpdates.MarkEnded!(ended, holding).model?.flips).toEqual({});
  });

  it('adds a trimmed name, and gives it back when the add fails on an empty field', () => {
    const typed = { ...list(), model: { draft: '  Walk ', flips: {} } };
    const asked = listUpdates.AddAsked!({ _tag: 'AddAsked' }, typed);
    expect(asked.model).toEqual({ draft: '' });
    expect(asked.command).toMatchObject({ args: { name: 'Walk' } });
    expect(
      listUpdates.AddAsked!(
        { _tag: 'AddAsked' },
        { ...list(), model: { draft: '  ', flips: {} } },
      ),
    ).toEqual({});
    const failed = { _tag: 'AddEnded', name: 'Walk', added: false } as const;
    expect(listUpdates.AddEnded!(failed, list()).model).toEqual({
      draft: 'Walk',
    });
    const retyped = { ...list(), model: { draft: 'Run', flips: {} } };
    expect(listUpdates.AddEnded!(failed, retyped)).toEqual({});
  });

  it('cheers each whole week in a row, only for ticking today', () => {
    const week = [
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      TODAY,
    ];
    const ticked = {
      id: 'read',
      name: 'Read',
      day: TODAY,
      done: true,
      today: TODAY,
    };
    expect(cheerOf(ticked, week)).toBe('Read: 7 days in a row');
    expect(cheerOf(ticked, week.slice(1))).toBeNull();
    expect(cheerOf({ ...ticked, day: '2026-12-02' }, week)).toBeNull();
    expect(cheerOf({ ...ticked, done: false }, week)).toBeNull();
  });
});
