import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { ToolGone } from '../../../../programs/contract/index.ts';

export class YoutubeFailed extends Data.TaggedError('YoutubeFailed')<{
  readonly why: string;
}> {}

export class Youtube extends Context.Service<
  Youtube,
  {
    readonly describe: (
      youtubeId: string,
      folder: string,
    ) => Effect.Effect<Described, YoutubeFailed | ToolGone>;
    readonly download: (
      youtubeId: string,
      folder: string,
      progress: (fraction: number) => Effect.Effect<void>,
    ) => Effect.Effect<string, YoutubeFailed | ToolGone>;
    readonly captions: (
      youtubeId: string,
      folder: string,
    ) => Effect.Effect<ReadonlyArray<CaptionWord>, YoutubeFailed | ToolGone>;
  }
>()('Library/server/Youtube') {}

export interface Described {
  readonly title: string;
  readonly channel: string;
  readonly seconds: number | null;
  readonly language: string | null;
  readonly picture: string | null;
}

export interface CaptionWord {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}
