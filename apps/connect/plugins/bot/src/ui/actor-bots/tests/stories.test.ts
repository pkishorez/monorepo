import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import page from '../../index.tsx';
import { stories } from '../stories/index.ts';
import { connect } from './world.ts';

const world = FakeWorld.make([connect], { stories });

describe('Bot stories', () => {
  for (const { id } of Story.list(world.stories))
    it(
      id,
      async () => {
        const report = await Effect.runPromise(
          Effect.scoped(
            Effect.flatMap(Story.headless(page.Page.actor, world), (stage) =>
              Story.play(stage, id, { timeout: 5_000 }),
            ),
          ),
        );
        expect(report.failure).toBeNull();
      },
      30_000,
    );
});
