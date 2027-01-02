import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';

export const DISK_IS_FULL = "This Computer's disk is full";

export class DiskFailed extends Data.TaggedError('DiskFailed')<{
  readonly message: string;
}> {}

type Done = Effect.Effect<void, DiskFailed>;

export class Disk extends Context.Service<
  Disk,
  {
    readonly realPath: (path: string) => Effect.Effect<string | null>;
    readonly look: (
      path: string,
    ) => Effect.Effect<FoundFile | null, DiskFailed>;
    readonly list: (
      folder: string,
    ) => Effect.Effect<ReadonlyArray<string>, DiskFailed>;
    readonly read: (
      path: string,
      range: Range,
    ) => Stream.Stream<Uint8Array<ArrayBuffer>, DiskFailed>;
    readonly write: (path: string, data: Uint8Array) => Done;
    readonly append: (path: string, data: Uint8Array) => Done;
    readonly move: (from: string, to: string) => Done;
    readonly remove: (path: string) => Done;
  }
>()('Server/service/Disk') {}

export interface FoundFile {
  readonly bytes: number;
  readonly changedAt: number;
}

export interface Range {
  readonly at: number;
  readonly bytes: number;
}
