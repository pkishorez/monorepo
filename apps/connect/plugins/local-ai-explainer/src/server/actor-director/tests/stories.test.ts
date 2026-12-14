import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import { journalFake } from '../../services/journal/fake/index.ts';
import { studioFake } from '../../services/studio/fake/index.ts';
import { Director } from '../index.ts';
import { stories } from '../stories/index.ts';

const world = FakeWorld.make([studioFake, journalFake], { stories });

describe('the Director stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Story.headless(Director, world), (stage) =>
            Story.play(stage, id),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
