import { Effect } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import { Router } from '@kestack/kabuki/routing';
import { describe, expect, it } from 'vitest';
import { world } from '../../fake.ts';
import { JustInCaseView, router } from '../index.ts';

const app = Router.view(router, JustInCaseView);

describe('Just in Case stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Story.headless(app, world), (stage) =>
            Story.play(stage, id),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
