import { Context } from 'effect';
import type { Effect } from 'effect';

export class KeptApps extends Context.Service<KeptApps, KeptAppsShape>()(
  'FakeApps/service/KeptApps',
) {}

export interface StoredApp {
  readonly id: string;
  readonly folder: string;
  readonly name: string;
}

export interface StoredProject {
  readonly id: string;
  readonly folder: string;
  readonly path: string;
  readonly name: string;
}

export interface RecentApp {
  readonly folder: string;
  readonly name: string;
}

export interface KeptAppsShape {
  readonly kept: Effect.Effect<ReadonlyArray<StoredApp> | null>;
  readonly recent: Effect.Effect<ReadonlyArray<RecentApp>>;
  readonly keep: (kept: ReadonlyArray<StoredApp>) => Effect.Effect<void>;
  readonly projects: Effect.Effect<ReadonlyArray<StoredProject> | null>;
  readonly keepProjects: (
    projects: ReadonlyArray<StoredProject>,
  ) => Effect.Effect<void>;
}
