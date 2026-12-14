import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import { diskFake } from '../../services/disk/fake/index.js';
import { Keeper } from '../index.js';
import { keeperStories } from '../stories/index.js';

const world = FakeWorld.make([diskFake], { stories: keeperStories });

describe('the Keeper', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Story.headless(Keeper, world), (stage) =>
            Story.play(stage, id, { timeout: 3_000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
