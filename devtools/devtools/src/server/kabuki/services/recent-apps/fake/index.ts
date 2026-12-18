import { Effect, Layer } from 'effect';

import { RecentApps, type RecentFakeApp } from '../contract/index.js';

export const recentApps = (
  before: ReadonlyArray<RecentFakeApp> = [],
): FakeRecentApps => {
  const disk = { recent: before };
  return {
    disk,
    layer: Layer.succeed(RecentApps)({
      kept: Effect.sync(() => disk.recent),
      keep: (recent) =>
        Effect.sync(() => {
          disk.recent = recent;
        }),
    }),
  };
};

export interface FakeRecentApps {
  readonly disk: { readonly recent: ReadonlyArray<RecentFakeApp> };
  readonly layer: Layer.Layer<RecentApps>;
}
