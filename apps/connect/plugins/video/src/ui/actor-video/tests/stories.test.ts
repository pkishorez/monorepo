import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import { Video } from '../index.ts';
import { stories } from '../stories/index.ts';
import { address, computers, device } from './world.ts';

const world = FakeWorld.make([computers, device, address], { stories });

describe('Video stories', () => {
  for (const { id } of Story.list(world.stories))
    it(
      id,
      async () => {
        const report = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(Story.headless(Video, world), (stage) =>
              Story.play(stage, id),
            ),
          ),
        );
        expect(report.failure).toBeNull();
      },
      20_000,
    );
});
