import { Effect, Layer } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import { Scene } from '@kestack/kabuki/fake';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { replicaLayer } from '../../replica/index.js';
import { Routed } from '../../routed.js';
import { world } from '../../world.js';

vi.mock('../../styles.css', () => ({}));

const layer = replicaLayer.pipe(
  Layer.provideMerge(world.layer),
  Layer.provideMerge(ReplicaMemory.layer()),
);

describe('DevTools scenes', () => {
  for (const { id } of Scene.list(world))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(
            Scene.headless(Routed, world, { url: '/', layer }),
            (stage) => Scene.play(stage, id, { timeout: 3000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
