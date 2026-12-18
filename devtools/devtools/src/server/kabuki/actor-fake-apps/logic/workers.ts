import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';

import { RecentApps } from '../../services/recent-apps/contract/index.js';
import type { FakeAppsShape } from './shared/index.js';

export const workers: WorkersOf<typeof FakeAppsShape> = {
  recall: {
    run: (self) =>
      Effect.gen(function* () {
        const recent = yield* (yield* RecentApps).kept;
        yield* self.send({ _tag: 'Recalled', recent });
      }),
  },
};
