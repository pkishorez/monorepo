import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { Scene } from '@kestack/kabuki/fake';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { App } from '../actor-app/index.ts';
import { replicaLayer } from '../replica/index.ts';
import { world } from '../world.ts';

const layer = replicaLayer.pipe(
  Layer.provideMerge(world.layer),
  Layer.provideMerge(ReplicaMemory.layer()),
);

describe('Connect scenes', () => {
  for (const { id } of Scene.list(world))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(
            Scene.headless(App, world, { input: { app: null }, layer }),
            (stage) => Scene.play(stage, id, { timeout: 3000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
