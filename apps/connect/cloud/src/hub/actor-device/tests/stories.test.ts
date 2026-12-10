import 'fake-indexeddb/auto';
import { Effect } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import { Router } from '@kestack/kabuki/routing';
import { describe, expect, it, vi } from 'vitest';
import { world } from '../../../fake.ts';
import { DeviceView, router } from '../index.ts';

const aPageThatIsNeverRestored = () => {};
vi.stubGlobal('addEventListener', aPageThatIsNeverRestored);
vi.stubGlobal('removeEventListener', aPageThatIsNeverRestored);

const app = Router.view(router, DeviceView);

describe('Device stories', () => {
  for (const { id } of Story.list(world.stories))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Story.headless(app, world, { url: '/' }), (stage) =>
            Story.play(stage, id),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
