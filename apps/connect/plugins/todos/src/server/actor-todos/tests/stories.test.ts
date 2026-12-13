import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import { shelfFake } from '../../services/shelf/fake/index.ts';
import { Todos } from '../index.ts';
import { stories } from '../stories/index.ts';

const world = FakeWorld.make([shelfFake], { stories });

describe('the Todos server Actor stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Story.headless(Todos, world), (stage) =>
            Story.play(stage, id),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
