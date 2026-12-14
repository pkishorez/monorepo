import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';

import { projectsFake } from '../../services/projects/fake/index.js';
import { Monoverse } from '../index.js';
import { monoverseStories } from '../stories/index.js';

const world = FakeWorld.make([projectsFake], { stories: monoverseStories });

const opened = {
  project: 'kestack',
  package: null,
  branch: null,
  base: null,
  changes: false,
};

describe('Monoverse stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(
            Story.headless(Monoverse, world, { input: opened }),
            (stage) => Story.play(stage, id, { timeout: 3_000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
