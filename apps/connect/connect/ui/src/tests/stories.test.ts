import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { App } from '../actor-app/index.ts';
import { replicaLayer } from '../replica/index.ts';
import { world } from '../world.ts';

const layer = replicaLayer.pipe(
  Layer.provideMerge(world.layer),
  Layer.provideMerge(ReplicaMemory.layer()),
);

describe('Connect stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(
            Story.headless(App, world, { input: { app: null }, layer }),
            (stage) => Story.play(stage, id, { timeout: 3000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
