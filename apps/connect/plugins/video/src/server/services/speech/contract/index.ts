import { Context, type Effect, type Scope } from 'effect';
import type { EdgeFailed } from '../../programs/contract/index.ts';

export class Speech extends Context.Service<
  Speech,
  {
    readonly runtimeInstalled: Effect.Effect<boolean>;
    readonly installRuntime: (
      progress: Progress,
    ) => Effect.Effect<void, EdgeFailed>;
    readonly modelInstalled: Effect.Effect<boolean>;
    readonly installModel: (
      progress: Progress,
    ) => Effect.Effect<void, EdgeFailed>;
    readonly load: Effect.Effect<Recognizer, EdgeFailed, Scope.Scope>;
  }
>()('Video/server/Speech') {
  static readonly SAMPLE_RATE = 16_000;
}

export interface Fetched {
  readonly done: number;
  readonly total: number | null;
}

export interface HeardWord {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

export interface Heard {
  readonly text: string;
  readonly words: ReadonlyArray<HeardWord>;
}

export interface Recognizer {
  readonly hear: (samples: Float32Array) => Effect.Effect<Heard, EdgeFailed>;
}

export type Progress = (fetched: Fetched) => Effect.Effect<void>;
