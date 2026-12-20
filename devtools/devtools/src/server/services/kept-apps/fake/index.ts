import { Effect, Layer } from 'effect';

import {
  KeptApps,
  type RecentApp,
  type StoredApp,
  type StoredProject,
} from '../contract/index.js';

export const keptApps = (
  recent: ReadonlyArray<RecentApp> = [],
): FakeKeptApps => {
  const disk: {
    kept: ReadonlyArray<StoredApp> | null;
    projects: ReadonlyArray<StoredProject> | null;
  } = { kept: null, projects: null };
  return {
    disk,
    layer: Layer.succeed(KeptApps)({
      kept: Effect.sync(() => disk.kept),
      recent: Effect.succeed(recent),
      keep: (kept) =>
        Effect.sync(() => {
          disk.kept = kept;
        }),
      projects: Effect.sync(() => disk.projects),
      keepProjects: (projects) =>
        Effect.sync(() => {
          disk.projects = projects;
        }),
    }),
  };
};

export interface FakeKeptApps {
  readonly disk: {
    readonly kept: ReadonlyArray<StoredApp> | null;
    readonly projects: ReadonlyArray<StoredProject> | null;
  };
  readonly layer: Layer.Layer<KeptApps>;
}
