import { Context } from 'effect';
import type { Effect } from 'effect';

import type { RecentFakeApp } from '../../../../rpc/contract/index.js';

export class RecentApps extends Context.Service<RecentApps, RecentAppsShape>()(
  'FakeApps/service/RecentApps',
) {}

export interface RecentAppsShape {
  readonly kept: Effect.Effect<ReadonlyArray<RecentFakeApp>>;
  readonly keep: (recent: ReadonlyArray<RecentFakeApp>) => Effect.Effect<void>;
}

export type { RecentFakeApp };
