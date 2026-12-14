import { Context, Data, type Effect } from 'effect';

export class WorkFailed extends Data.TaggedError('WorkFailed')<{
  readonly why: string;
}> {}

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

export type SoundRate = 16_000;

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

export interface Plan {
  readonly fps: number;
  readonly origin: number;
  readonly length: number;
  readonly fade: number;
  readonly kept: ReadonlyArray<{
    readonly start: number;
    readonly end: number;
  }>;
}
