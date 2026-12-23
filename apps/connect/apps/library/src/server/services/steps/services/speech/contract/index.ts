import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { Levels } from '../../media/contract/index.ts';

export class SpeechFailed extends Data.TaggedError('SpeechFailed')<{
  readonly why: string;
}> {}

export class Speech extends Context.Service<
  Speech,
  {
    readonly hear: (
      sound: { readonly file: string; readonly levels: Levels },
      progress: {
        readonly getting: (fraction: number) => Effect.Effect<void>;
        readonly hearing: (fraction: number) => Effect.Effect<void>;
      },
    ) => Effect.Effect<ReadonlyArray<Word>, SpeechFailed>;
  }
>()('Library/server/Speech') {}

export interface Word {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}
