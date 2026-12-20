import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Scene } from '@kestack/kabuki/fake';
import { Server } from '../actor-server/index.ts';
import { input, world } from '../world.ts';

describe('Connect server scenes', () => {
  for (const { id } of Scene.list(world))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Scene.headless(Server, world, { input }), (stage) =>
            Scene.play(stage, id, { timeout: 4000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
