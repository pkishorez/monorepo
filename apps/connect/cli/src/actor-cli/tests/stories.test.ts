import { Effect } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import { describe, expect, it } from 'vitest';
import { devInput, makeWorld } from '../../fakes.js';
import { Cli } from '../index.js';

const world = makeWorld();

describe('Cli stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(
            Story.headless(Cli, world, { input: devInput() }),
            (stage) => Story.play(stage, id, { timeout: 3_000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
