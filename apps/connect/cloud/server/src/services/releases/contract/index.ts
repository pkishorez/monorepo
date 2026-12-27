import { Context } from 'effect';
import type { Effect } from 'effect';
import type { File } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type { Release } from '@kestack/connect-releases';

export class Releases extends Context.Service<
  Releases,
  {
    readonly join: (userId: string) => Effect.Effect<Release>;
    readonly current: (userId: string) => Effect.Effect<Release | null>;
    readonly newer: (userId: string) => Effect.Effect<Release | null>;
    readonly update: (userId: string) => Effect.Effect<void>;
    readonly download: (sha256: string) => File;
    readonly file: (key: string) => Effect.Effect<ReleasedFile | null>;
  }
>()('Cloud/service/Releases') {}

export interface ReleasedFile {
  readonly body: ReadableStream;
  readonly contentType: string;
  readonly changes: boolean;
}
