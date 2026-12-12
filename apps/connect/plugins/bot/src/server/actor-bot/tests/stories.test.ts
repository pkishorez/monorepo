import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import { Bot } from '../index.ts';
import { stories } from '../stories/index.ts';
import { computer } from './world.ts';

const world = FakeWorld.make([computer], { stories });

describe('Bot server stories', () => {
  for (const { id } of Story.list(world.stories))
    it(
      id,
      async () => {
        const report = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(Story.headless(Bot, world), (stage) =>
              Story.play(stage, id, { timeout: 5_000 }),
            ),
          ),
        );
        expect(report.failure).toBeNull();
      },
      30_000,
    );
});
