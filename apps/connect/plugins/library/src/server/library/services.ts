import { Context, Data, type Effect, type Scope, type Stream } from 'effect';
import type { Block } from '../../actions.ts';
import type { Plan, Word } from './edit/index.ts';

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

export const TOOLS = ['yt-dlp', 'ffmpeg'] as const;

export type Tool = (typeof TOOLS)[number];

export class Setup extends Context.Service<
  Setup,
  {
    readonly missing: Effect.Effect<ReadonlyArray<Tool>>;
    readonly install: (missing: ReadonlyArray<Tool>) => string;
  }
>()('Library/server/Setup') {}

export interface Probe {
  readonly duration: number;
  readonly fps: number;
  readonly videoStart: number;
  readonly audioStart: number;
  readonly bitrate: number | null;
  readonly soundBitrate: number | null;
  readonly sampleRate: number;
  readonly channels: number;
  readonly hasSound: boolean;
  readonly videoDuration: number | null;
  readonly audioDuration: number | null;
}

export interface Rendered {
  readonly size: number;
  readonly probe: Probe;
}

export class WorkFailed extends Data.TaggedError('WorkFailed')<{
  readonly why: string;
}> {}

export const SOUND_RATE = 16_000;

export class Workshop extends Context.Service<
  Workshop,
  {
    readonly probe: (file: string) => Effect.Effect<Probe, WorkFailed>;
    readonly sound: (
      file: string,
      progress: (fraction: number) => Effect.Effect<void>,
    ) => Effect.Effect<Int16Array, WorkFailed>;
    readonly render: (
      job: {
        readonly file: string;
        readonly out: string;
        readonly plan: Plan;
        readonly probe: Probe;
      },
      progress: (fraction: number) => Effect.Effect<void>,
    ) => Effect.Effect<Rendered, WorkFailed>;
  }
>()('Library/server/Workshop') {}

export class SpeechFailed extends Data.TaggedError('SpeechFailed')<{
  readonly why: string;
}> {}

export interface Listener {
  readonly hear: (
    samples: Float32Array,
  ) => Effect.Effect<ReadonlyArray<Word>, SpeechFailed>;
}

export class Ears extends Context.Service<
  Ears,
  {
    readonly ready: Effect.Effect<boolean>;
    readonly install: (
      progress: (fraction: number | null) => Effect.Effect<void>,
    ) => Effect.Effect<void, SpeechFailed>;
    readonly listen: Effect.Effect<Listener, SpeechFailed, Scope.Scope>;
  }
>()('Library/server/Ears') {}

export class JudgeAway extends Data.TaggedError('JudgeAway')<{
  readonly why: string;
}> {}

export class Judge extends Context.Service<
  Judge,
  {
    readonly ask: (prompt: string) => Effect.Effect<string, JudgeAway>;
  }
>()('Library/server/Judge') {}

export interface Page {
  readonly title: string | null;
  readonly about: string | null;
  readonly picture: string | null;
  readonly framed: boolean;
  readonly blocks: ReadonlyArray<Block>;
  readonly why: string | null;
}

export class PageAway extends Data.TaggedError('PageAway')<{
  readonly why: string;
}> {}

export class Pages extends Context.Service<
  Pages,
  { readonly read: (url: string) => Effect.Effect<Page, PageAway> }
>()('Library/server/Pages') {}
