import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Download } from '@kestack/plugin-downloads';

export class DownloadsFailed extends Data.TaggedError('DownloadsFailed')<{
  readonly message: string;
}> {}

export class Downloads extends Context.Service<
  Downloads,
  {
    readonly start: (which: {
      readonly id: string;
      readonly url: string;
      readonly title: string;
      readonly sha256?: string;
    }) => Effect.Effect<void, DownloadsFailed>;
    readonly remove: (id: string) => Effect.Effect<void, DownloadsFailed>;
    readonly list: Stream.Stream<ReadonlyArray<Download>, DownloadsFailed>;
    readonly open: (id: string) => Effect.Effect<Blob, DownloadsFailed>;
  }
>()('CloudUi/service/Downloads') {}

export type { Download } from '@kestack/plugin-downloads';
