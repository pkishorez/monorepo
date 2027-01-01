import { Duration, Effect } from 'effect';
import { expect, it } from 'vitest';
import type { FlowStage, Touch } from '@kestack/kabuki/fake/types';
import { acting } from '../real/acting/acting.ts';
import { makeReading } from '../real/acting/reading.ts';

const LONGEST = 1_500;

it('types any text within 1.5 seconds, from pressing the field to the last of its three parts', async () => {
  let now = 0;
  const clock = {
    now: () => now,
    sleep: (time: Duration.Duration) =>
      Effect.sync(() => void (now += Duration.toMillis(time))),
  } as FlowStage['clock'];
  const element = document.createElement('textarea');
  document.body.append(element);
  const phases: ReadonlyArray<Touch['phase']> = [
    'Presses',
    'Types',
    'Types',
    'Types',
    'Leaves',
  ];
  await Effect.runPromise(
    Effect.scoped(
      Effect.flatMap(
        acting(clock, () => {}),
        ({ acts }) =>
          Effect.forEach(phases, (phase) =>
            acts({ act: 'Type', phase, element }),
          ),
      ),
    ),
  );
  element.remove();
  expect(now).toBeGreaterThan(0);
  expect(now).toBeLessThanOrEqual(LONGEST);
});

it('gives time to read what is new, more for more words, and never over 1.5 seconds', async () => {
  const shown = document.createElement('p');
  document.body.append(shown);
  shown.getBoundingClientRect = () => new DOMRect(0, 0, 100, 20);
  const readFor = (words: number) => {
    shown.textContent = Array.from(
      { length: words },
      (_, at) => `${words}-${at}`,
    ).join(' ');
    return reads;
  };
  let now = 0;
  const clock = {
    now: () => now,
    sleep: (time: Duration.Duration) =>
      Effect.sync(() => void (now += Duration.toMillis(time))),
  } as FlowStage['clock'];
  const { reads } = makeReading(clock);
  const took = (reading: Effect.Effect<void>) => {
    const before = now;
    Effect.runSync(reading);
    return now - before;
  };
  took(reads);
  const nothing = took(reads);
  const few = took(readFor(4));
  const many = took(readFor(400));
  shown.remove();
  expect(nothing).toBeLessThan(few);
  expect(few).toBeLessThan(many);
  expect(many).toBeLessThanOrEqual(LONGEST);
});
