import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Story } from '@kestack/kabuki/fake';
import { Accounts } from '../index.ts';
import { openingFake } from '../../services/opening/fake/index.ts';
import { accountsStories } from '../stories/index.ts';

const world = FakeWorld.make([openingFake], {
  stories: accountsStories as never,
});

describe('which account the app opens', () => {
  for (const { id } of Story.list(world.stories))
    it(id, { timeout: 20_000 }, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Story.headless(Accounts, world), (stage) =>
            Story.play(stage, id, { timeout: 5_000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
