import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { AppOnComputer } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import type { WantedApp } from '@kestack/connect-contracts/cloud-server/for-connect-server';

export class AppUnknown extends Data.TaggedError('AppUnknown')<{
  readonly app: string;
}> {
  override readonly message = `There is no App called ${this.app}.`;
}

export class CannotUpdate extends Data.TaggedError('CannotUpdate')<{
  readonly message: string;
}> {}

export class Releases extends Context.Service<
  Releases,
  {
    readonly seenBy: (userId: string) => Effect.Effect<ReleasesSeen>;
    readonly connectFor: (userId: string) => Effect.Effect<ConnectToRun>;
    readonly appsFor: (
      userId: string,
      apps: ReadonlyArray<AppOnComputer>,
    ) => Effect.Effect<ReadonlyArray<WantedApp>>;
    readonly addApp: (
      userId: string,
      app: string,
    ) => Effect.Effect<void, AppUnknown>;
    readonly removeApp: (userId: string, app: string) => Effect.Effect<void>;
    readonly update: (userId: string) => Effect.Effect<void>;
    readonly updateApp: (
      userId: string,
      app: string,
    ) => Effect.Effect<void, CannotUpdate>;
    readonly file: (path: string) => Effect.Effect<ReleasedFile | null>;
  }
>()('Cloud/service/Releases') {}

export interface Versions {
  readonly connect: string;
  readonly apps: { readonly [id: string]: string };
}

export interface AppInfo {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly description: string;
}

export interface ReleasesSeen {
  readonly yours: Versions;
  readonly latest: Versions;
  readonly apps: ReadonlyArray<AppInfo>;
}

export interface ConnectToRun {
  readonly launcher: string;
  readonly connect: {
    readonly version: string;
    readonly url: string;
    readonly sha256: string;
  };
}

export interface ReleasedFile {
  readonly body: ReadableStream;
  readonly contentType: string;
}
