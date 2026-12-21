import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { AppManifest } from '@kestack/connect-contracts/cloud/for-connect-server';

export class AppFilesFailed extends Data.TaggedError('AppFilesFailed')<{
  readonly message: string;
}> {}

export class AppFiles extends Context.Service<
  AppFiles,
  {
    readonly install: (
      app: AppRelease,
    ) => Effect.Effect<string, AppFilesFailed>;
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

export interface AppRelease extends Installed {
  readonly manifest: AppManifest;
  readonly server: { readonly url: string; readonly sha256: string };
}

export interface OnDisk {
  readonly withData: ReadonlyArray<string>;
  readonly versions: ReadonlyArray<Installed>;
}
