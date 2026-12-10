import { Context, Data, type Effect, type Scope, type Stream } from 'effect';

export interface Info {
  readonly title: string | null;
  readonly channel: string | null;
  readonly duration: number | null;
  readonly thumbnail: string | null;
  readonly parts: number;
}

export interface Downloaded {
  readonly size: number;
  readonly bytes: Stream.Stream<Uint8Array, DownloadFailed>;
}

export class DownloadFailed extends Data.TaggedError('DownloadFailed')<{
  readonly why: string;
}> {}

export class Downloader extends Context.Service<
  Downloader,
  {
    readonly info: (url: string) => Effect.Effect<Info, DownloadFailed>;
    readonly download: (
      url: string,
      parts: number,
      progress: (fraction: number) => Effect.Effect<void>,
    ) => Effect.Effect<Downloaded, DownloadFailed, Scope.Scope>;
  }
>()('Video/server/Downloader') {}

export const TOOLS = ['yt-dlp', 'ffmpeg'] as const;

export type Tool = (typeof TOOLS)[number];

export class Setup extends Context.Service<
  Setup,
  {
    readonly missing: Effect.Effect<ReadonlyArray<Tool>>;
    readonly install: (missing: ReadonlyArray<Tool>) => string;
  }
>()('Video/server/Setup') {}
