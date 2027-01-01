import { Duration, Effect } from 'effect';
import { expect, it } from 'vitest';
import type { FlowStage, Touch } from '@kestack/kabuki/fake/types';
import { acting } from '../real/acting/acting.ts';

const LONGEST = 1_500;

it('types into a field within 1.5 seconds, from going there to the last of its three parts', async () => {
  let now = 0;
  const clock = {
    now: () => now,
    sleep: (time: Duration.Duration) =>
      Effect.sync(() => void (now += Duration.toMillis(time))),
  } as FlowStage['clock'];
  const element = document.createElement('textarea');
  document.body.append(element);
  const phases: ReadonlyArray<Touch['phase']> = [
    'Goes',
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
