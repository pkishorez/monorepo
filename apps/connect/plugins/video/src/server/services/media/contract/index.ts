import { Context, type Effect } from 'effect';
import type { Range } from '../../../../contract/index.ts';
import { type EdgeFailed, Missing } from '../../programs/contract/index.ts';

export class Media extends Context.Service<
  Media,
  {
    readonly probe: (file: string) => Effect.Effect<Probe, EdgeFailed>;
    readonly audio: (
      input: AudioInput,
    ) => Effect.Effect<ReadonlyArray<Range>, EdgeFailed>;
    readonly render: (input: RenderInput) => Effect.Effect<void, EdgeFailed>;
    readonly clip: (input: ClipInput) => Effect.Effect<void, EdgeFailed>;
    readonly ready: (program: Program) => Effect.Effect<void, Missing>;
  }
>()('Video/server/Media') {
  static readonly AUDIO_RATE = 16_000;

  static readonly missing = (program: Program) =>
    new Missing({
      message: `${program} is not installed on this computer.`,
      instruction:
        program === 'ffmpeg'
          ? 'Install it with `brew install ffmpeg`, then retry.'
          : 'It comes with ffmpeg: install it with `brew install ffmpeg`, then retry.',
      command: 'brew install ffmpeg',
    });
}

export type Program = 'ffmpeg' | 'ffprobe';

export interface Probe {
  readonly duration: number;
  readonly fps: number;
  readonly videoStart: number;
  readonly audioStart: number;
  readonly bitrate: number | null;
  readonly sampleRate: number;
  readonly channels: number;
}

export interface AudioInput {
  readonly original: string;
  readonly out: string;
  readonly progress: (fraction: number) => Effect.Effect<void>;
}

export interface RenderInput {
  readonly original: string;
  readonly kept: ReadonlyArray<Range>;
  readonly fps: number;
  readonly origin: number;
  readonly folder: string;
  readonly out: string;
  readonly progress: (fraction: number) => Effect.Effect<void>;
  readonly say: (text: string) => Effect.Effect<void>;
}

export interface ClipInput {
  readonly original: string;
  readonly ranges: ReadonlyArray<Range>;
  readonly out: string;
}
