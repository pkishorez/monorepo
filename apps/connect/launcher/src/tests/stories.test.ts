import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Launcher } from '../actor-launcher/index.ts';
import { world } from '../world.ts';
import { input } from './fixtures/input.ts';

describe('Launcher stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Story.headless(Launcher, world, { input }), (stage) =>
            Story.play(stage, id, { timeout: 4000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
