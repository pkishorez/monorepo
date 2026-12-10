import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import { Bookmarks } from '../index.ts';
import { stories } from '../stories/index.ts';
import { computers } from './world.ts';

const world = FakeWorld.make([computers], { stories });

describe('Bookmarks stories', () => {
  for (const { id } of Story.list(world.stories))
    it(
      id,
      async () => {
        const report = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(Story.headless(Bookmarks, world), (stage) =>
              Story.play(stage, id),
            ),
          ),
        );
        expect(report.failure).toBeNull();
      },
      20_000,
    );
});
