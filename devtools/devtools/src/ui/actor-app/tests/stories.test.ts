import { Effect, Layer } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { RunningFakeApps } from '../../replica/index.js';
import { Routed } from '../../routed.js';
import { world } from '../../world.js';

vi.mock('../../styles.css', () => ({}));

const layer = RunningFakeApps.layer.pipe(
  Layer.provideMerge(world.layer),
  Layer.provideMerge(ReplicaMemory.layer()),
);

describe('DevTools stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(
            Story.headless(Routed, world, { url: '/', layer }),
            (stage) => Story.play(stage, id, { timeout: 3000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
