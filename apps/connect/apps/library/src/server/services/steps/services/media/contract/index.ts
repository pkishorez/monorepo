import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { ToolGone } from '../../../../programs/contract/index.ts';

export class MediaFailed extends Data.TaggedError('MediaFailed')<{
  readonly why: string;
}> {}

export class Media extends Context.Service<
  Media,
  {
    readonly probe: (
      file: string,
    ) => Effect.Effect<Probe, MediaFailed | ToolGone>;
    readonly sound: (
      job: {
        readonly file: string;
        readonly probe: Probe;
        readonly out: string | null;
      },
      progress: (fraction: number) => Effect.Effect<void>,
    ) => Effect.Effect<Levels, MediaFailed | ToolGone>;
    readonly cut: (
      job: {
        readonly file: string;
        readonly probe: Probe;
        readonly plan: CutPlan;
        readonly folder: string;
      },
      progress: (fraction: number) => Effect.Effect<void>,
    ) => Effect.Effect<
      { readonly file: string; readonly seconds: number },
      MediaFailed | ToolGone
    >;
  }
>()('Library/server/Media') {}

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

export interface Levels {
  readonly rate: number;
  readonly step: number;
  readonly start: number;
  readonly db: Float32Array;
}

export interface CutPlan {
  readonly fps: number;
  readonly origin: number;
  readonly length: number;
  readonly fade: number;
  readonly kept: ReadonlyArray<{
    readonly start: number;
    readonly end: number;
  }>;
}
