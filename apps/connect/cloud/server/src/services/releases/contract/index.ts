import { Context } from 'effect';
import type { Effect } from 'effect';
import type { WantedApp } from '@kestack/connect-contracts/cloud-server/for-connect-server';

export class Releases extends Context.Service<
  Releases,
  {
    readonly seenBy: (userId: string) => Effect.Effect<ReleasesSeen>;
    readonly connectFor: (userId: string) => Effect.Effect<ConnectToRun>;
    readonly appsFor: (
      userId: string,
      ids: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<WantedApp>>;
    readonly update: (userId: string) => Effect.Effect<void>;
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
