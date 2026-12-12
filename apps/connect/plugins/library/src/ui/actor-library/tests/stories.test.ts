import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import { stories } from '../stories/index.ts';
import page from '../../index.tsx';
import { address, connect, device } from './world.ts';

const world = FakeWorld.make([connect, device, address], { stories });

describe('Library stories', () => {
  for (const { id } of Story.list(world.stories))
    it(
      id,
      async () => {
        const report = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(Story.headless(page.Page.actor, world), (stage) =>
              Story.play(stage, id),
            ),
          ),
        );
        expect(report.failure).toBeNull();
      },
      20_000,
    );
});
