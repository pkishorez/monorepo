import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';

import { readsLayer } from '../../replica/index.js';
import { projectsFake } from '../../services/projects/fake/index.js';
import { Monoverse } from '../index.js';
import { monoverseStories } from '../stories/index.js';

const world = FakeWorld.make([projectsFake], { stories: monoverseStories });

const layer = readsLayer.pipe(
  Layer.provideMerge(Layer.merge(world.layer, ReplicaMemory.layer())),
);

const nowhere = {
  project: null,
  package: null,
  branch: null,
  base: null,
  mode: 'files' as const,
  file: null,
  shots: false,
};

describe('Monoverse stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(
            Story.headless(Monoverse, world, { input: nowhere, layer }),
            (stage) => Story.play(stage, id, { timeout: 3_000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
