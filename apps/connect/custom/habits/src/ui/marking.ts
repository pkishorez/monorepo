import { useEffect, useRef, useState } from 'react';
import { Effect, Exit } from 'effect';
import { currentStreak } from '../habits/days.ts';
import type { Habit } from '../plugin.ts';
import { inARow } from './calendar.ts';
import { useSandbox } from './sandbox.ts';
import { useSay } from './say.ts';

interface Flip {
  readonly done: boolean;
  readonly settled: boolean;
}

const keyOf = (id: string, day: string) => `${id}/${day}`;

const holds = (habits: ReadonlyArray<Habit>, id: string, day: string) =>
  habits.find((habit) => habit.id === id)?.days.includes(day) ?? false;

const without = (flips: ReadonlyMap<string, Flip>, key: string) => {
  const next = new Map(flips);
  next.delete(key);
  return next;
};

export function useMarking(habits: ReadonlyArray<Habit>, today: string) {
  const { api, run } = useSandbox();
  const say = useSay();
  const [flips, setFlips] = useState<ReadonlyMap<string, Flip>>(new Map());
  const latest = useRef(habits);

  useEffect(() => {
    latest.current = habits;
    setFlips((now) =>
      [...now.values()].some(({ settled }) => settled)
        ? new Map([...now].filter(([, { settled }]) => !settled))
        : now,
    );
  }, [habits]);

  const isDone = (habit: Habit, day: string) =>
    flips.get(keyOf(habit.id, day))?.done ?? habit.days.includes(day);

  const toggle = async (habit: Habit, day: string) => {
    const key = keyOf(habit.id, day);
    const flip = flips.get(key);
    if (flip !== undefined && !flip.settled) return;
    const done = !isDone(habit, day);
    setFlips((now) => new Map(now).set(key, { done, settled: false }));
    const marked = await run(
      Effect.exit(api.Mark({ id: habit.id, day, done })),
    );
    if (Exit.isFailure(marked)) {
      setFlips((now) => without(now, key));
      say(`Could not mark “${habit.name}”. Try again.`, 'error');
      return;
    }
    setFlips((now) =>
      holds(latest.current, habit.id, day) === done
        ? without(now, key)
        : new Map(now).set(key, { done, settled: true }),
    );
    const streak = currentStreak(marked.value.days, today);
    if (done && day === today && streak > 0 && streak % 7 === 0)
      say(`${habit.name}: ${inARow(streak)}`, 'success');
  };

  return { isDone, toggle };
}
