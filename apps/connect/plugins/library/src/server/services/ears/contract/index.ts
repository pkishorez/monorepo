import { Context, Data, type Effect, type Scope } from 'effect';

export class SpeechFailed extends Data.TaggedError('SpeechFailed')<{
  readonly why: string;
}> {}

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

export type HearingRate = 16_000;

export interface Word {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

export interface Listener {
  readonly hear: (
    samples: Float32Array,
  ) => Effect.Effect<ReadonlyArray<Word>, SpeechFailed>;
}
