import { Context, Data } from 'effect';
import type { Effect, Scope } from 'effect';
import type { WantedApp } from '@kestack/connect-contracts/cloud-server/for-connect-server';

export class AppFilesFailed extends Data.TaggedError('AppFilesFailed')<{
  readonly message: string;
}> {}

export class AppFiles extends Context.Service<
  AppFiles,
  {
    readonly remembered: Effect.Effect<
      ReadonlyArray<WantedApp> | null,
      AppFilesFailed
    >;
    readonly remember: (
      apps: ReadonlyArray<WantedApp>,
    ) => Effect.Effect<void, AppFilesFailed>;
    readonly install: (
      app: AppRelease,
    ) => Effect.Effect<string, AppFilesFailed>;
    readonly holdData: (id: string) => Effect.Effect<void, never, Scope.Scope>;
    readonly dataFolder: (id: string) => Effect.Effect<string, AppFilesFailed>;
    readonly scan: Effect.Effect<OnDisk, AppFilesFailed>;
    readonly removeData: (id: string) => Effect.Effect<void, AppFilesFailed>;
    readonly removeVersion: (
      installed: Installed,
    ) => Effect.Effect<void, AppFilesFailed>;
  }
>()('Server/service/AppFiles') {}

export interface Installed {
  readonly id: string;
  readonly version: string;
}

export interface AppDownload {
  readonly url: string;
  readonly sha256: string;
}

export interface AppRelease extends Installed {
  readonly manifest: AppDownload;
  readonly server: AppDownload;
}

export interface OnDisk {
  readonly withData: ReadonlyArray<string>;
  readonly versions: ReadonlyArray<Installed>;
}
