import { Context, Data } from 'effect';
import type { Effect, Schema, Scope } from 'effect';
import type { Shorten } from '../../../rpc/library/contract/index.ts';

export class FilesFailed extends Data.TaggedError('FilesFailed')<{
  readonly why: string;
}> {}

export class Files extends Context.Service<
  Files,
  {
    readonly path: (videoId: string, name: VideoFileName) => string;
    readonly onDisk: (path: string) => string;
    readonly served: (path: string) => Effect.Effect<string | null>;
    readonly readSize: (path: string) => Effect.Effect<number | null>;
    readonly workFolder: (
      videoId: string,
    ) => Effect.Effect<string, FilesFailed, Scope.Scope>;
    readonly keep: (
      from: string,
      path: string,
    ) => Effect.Effect<{ readonly size: number }, FilesFailed>;
    readonly readNote: <A>(
      path: string,
      schema: Schema.Codec<A, unknown>,
    ) => Effect.Effect<A | null>;
    readonly writeNote: (
      path: string,
      value: unknown,
    ) => Effect.Effect<void, FilesFailed>;
    readonly removeShorts: (
      videoId: string,
      but: Shorten,
    ) => Effect.Effect<void, FilesFailed>;
    readonly removeVideo: (videoId: string) => Effect.Effect<void, FilesFailed>;
    readonly speechFolder: Effect.Effect<string, FilesFailed>;
  }
>()('Library/server/Files') {}

export type VideoFileName =
  | 'original.mp4'
  | 'picture.jpg'
  | 'words.json'
  | 'found-cuts.json'
  | 'summary.json'
  | `short-${Shorten}.mp4`
  | `cuts-${Shorten}.json`;
