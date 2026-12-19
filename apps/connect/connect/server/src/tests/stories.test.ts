import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Server } from '../actor-server/index.ts';
import { input, world } from '../world.ts';

describe('Connect server stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Story.headless(Server, world, { input }), (stage) =>
            Story.play(stage, id, { timeout: 4000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
