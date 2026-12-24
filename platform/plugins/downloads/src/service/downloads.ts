import { Data, Schema, type Effect, type Stream } from 'effect';
import type { Reason } from '../contract/index.ts';

export const DownloadStatus = Schema.TaggedUnion({
  Downloading: { done: Schema.Number, total: Schema.NullOr(Schema.Number) },
  Paused: { done: Schema.Number, total: Schema.NullOr(Schema.Number) },
  Done: { size: Schema.Number },
  Failed: { why: Schema.String },
});
export type DownloadStatus = typeof DownloadStatus.Type;

export const Download = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  title: Schema.String,
  status: DownloadStatus,
});
export type Download = typeof Download.Type;

export const DownloadsSupport = Schema.TaggedUnion({
  Background: {},
  WhileOpen: { reason: Schema.Literals(['Browser', 'AppLacksPlugin']) },
});
export type DownloadsSupport = typeof DownloadsSupport.Type;

export class DownloadsError extends Data.TaggedError('DownloadsError')<{
  readonly reason: Reason;
  readonly why: string;
}> {}

export interface StartOptions {
  readonly id: string;
  readonly url: string;
  readonly title?: string;
  readonly sha256?: string;
}

export interface DownloadsService {
  readonly support: DownloadsSupport;
  readonly start: (
    options: StartOptions,
  ) => Effect.Effect<void, DownloadsError>;
  readonly pause: (id: string) => Effect.Effect<void, DownloadsError>;
  readonly resume: (id: string) => Effect.Effect<void, DownloadsError>;
  readonly remove: (id: string) => Effect.Effect<void, DownloadsError>;
  readonly list: Stream.Stream<ReadonlyArray<Download>, DownloadsError>;
  readonly url: (id: string) => Effect.Effect<string, DownloadsError>;
  readonly file: (id: string) => Effect.Effect<Blob, DownloadsError>;
  readonly read: (
    id: string,
  ) => Effect.Effect<Uint8Array<ArrayBuffer>, DownloadsError>;
}
