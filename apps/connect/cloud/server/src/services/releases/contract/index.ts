import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { File } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type { Release, ReleasedApp } from '@kestack/connect-releases';

export class AppNotOffered extends Data.TaggedError('AppNotOffered')<{
  readonly message: string;
}> {}

export class Releases extends Context.Service<
  Releases,
  {
    readonly join: (userId: string) => Effect.Effect<Release>;
    readonly current: (userId: string) => Effect.Effect<Release | null>;
    readonly latest: Effect.Effect<Release>;
    readonly appsOf: (
      userId: string,
      added: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<ReleasedApp>>;
    readonly updateConnect: (userId: string) => Effect.Effect<void>;
    readonly updateApp: (
      userId: string,
      app: string,
    ) => Effect.Effect<void, AppNotOffered>;
    readonly pickApp: (
      userId: string,
      app: string,
    ) => Effect.Effect<void, AppNotOffered>;
    readonly releasedAt: (build: {
      readonly server: string;
      readonly ui: string;
    }) => Effect.Effect<string | null>;
    readonly download: (sha256: string) => File;
    readonly file: (key: string) => Effect.Effect<ReleasedFile | null>;
  }
>()('Cloud/service/Releases') {}

export interface ReleasedFile {
  readonly body: ReadableStream;
  readonly contentType: string;
  readonly uploaded: Date | null;
  readonly changes: boolean;
}
