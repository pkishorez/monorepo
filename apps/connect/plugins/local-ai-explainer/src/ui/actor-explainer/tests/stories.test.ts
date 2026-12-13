import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { world } from '../../../fake.ts';
import page from '../../index.tsx';

describe('Explainer stories', () => {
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
      20_000,
    );
});
