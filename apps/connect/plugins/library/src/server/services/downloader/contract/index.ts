import { Context, Data, type Effect, type Scope, type Stream } from 'effect';

export class DownloadFailed extends Data.TaggedError('DownloadFailed')<{
  readonly why: string;
}> {}

export class Downloader extends Context.Service<
  Downloader,
  {
    readonly info: (url: string) => Effect.Effect<Info, DownloadFailed>;
    readonly download: (
      url: string,
      given: { readonly parts: number; readonly soundOnly: boolean },
      progress: (fraction: number) => Effect.Effect<void>,
    ) => Effect.Effect<Downloaded, DownloadFailed, Scope.Scope>;
  }
>()('Library/server/Downloader') {}

export interface Info {
  readonly title: string | null;
  readonly channel: string | null;
  readonly duration: number | null;
  readonly thumbnail: string | null;
  readonly parts: number;
  readonly language?: string | null;
}

export interface Downloaded {
  readonly size: number;
  readonly bytes: Stream.Stream<Uint8Array, DownloadFailed>;
}
