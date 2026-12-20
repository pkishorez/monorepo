import { Effect, Layer } from 'effect';

import { KeptApps, type RecentApp, type StoredApp } from '../contract/index.js';

export const keptApps = (
  recent: ReadonlyArray<RecentApp> = [],
): FakeKeptApps => {
  const disk: { kept: ReadonlyArray<StoredApp> | null } = { kept: null };
  return {
    disk,
    layer: Layer.succeed(KeptApps)({
      kept: Effect.sync(() => disk.kept),
      recent: Effect.succeed(recent),
      keep: (kept) =>
        Effect.sync(() => {
          disk.kept = kept;
        }),
    }),
  };
};

export interface FakeKeptApps {
  readonly disk: { readonly kept: ReadonlyArray<StoredApp> | null };
  readonly layer: Layer.Layer<KeptApps>;
}
