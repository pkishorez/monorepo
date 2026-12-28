import { Context, Data } from 'effect';
import type { Effect, Scope } from 'effect';
import type { WantedApp } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type { Builds } from '@kestack/connect-contracts/connect-server/for-connect-ui';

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
    readonly install: (app: AppServer) => Effect.Effect<string, AppFilesFailed>;
    readonly folderFor: (id: string) => Effect.Effect<string, AppFilesFailed>;
    readonly builds: (id: string) => Effect.Effect<Builds, AppFilesFailed>;
    readonly keepBuilds: (
      id: string,
      builds: Builds,
    ) => Effect.Effect<void, AppFilesFailed>;
    readonly holdData: (id: string) => Effect.Effect<void, never, Scope.Scope>;
    readonly dataFolder: (id: string) => Effect.Effect<string, AppFilesFailed>;
    readonly scan: Effect.Effect<OnDisk, AppFilesFailed>;
    readonly removeData: (id: string) => Effect.Effect<void, AppFilesFailed>;
    readonly removeServer: (
      installed: Installed,
    ) => Effect.Effect<void, AppFilesFailed>;
  }
>()('Server/service/AppFiles') {}

export interface Installed {
  readonly id: string;
  readonly sha256: string;
}

export interface AppDownload {
  readonly url: string | null;
  readonly sha256: string;
}

export interface AppServer {
  readonly id: string;
  readonly server: AppDownload;
}

export interface OnDisk {
  readonly withData: ReadonlyArray<string>;
  readonly servers: ReadonlyArray<Installed>;
}

export type { Builds };
