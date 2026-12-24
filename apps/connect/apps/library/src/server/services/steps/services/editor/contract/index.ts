import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { ToolGone } from '../../../../programs/contract/index.ts';

export class EditorFailed extends Data.TaggedError('EditorFailed')<{
  readonly why: string;
}> {}

export class Editor extends Context.Service<
  Editor,
  {
    readonly findCuts: (
      told: Told,
      progress: (fraction: number) => Effect.Effect<void>,
    ) => Effect.Effect<ReadonlyArray<FoundCut>, EditorFailed | ToolGone>;
    readonly summarise: (
      told: Told,
      progress: (fraction: number) => Effect.Effect<void>,
    ) => Effect.Effect<Summarised, EditorFailed | ToolGone>;
  }
>()('Library/server/Editor') {}

export interface Told {
  readonly title: string;
  readonly channel: string;
  readonly sentences: ReadonlyArray<{
    readonly n: number;
    readonly start: number;
    readonly text: string;
  }>;
}

export interface FoundCut {
  readonly from: number;
  readonly to: number;
  readonly kind: 'Ad' | 'Ask' | 'FillerTalk';
  readonly lightest: 'Light' | 'Normal' | 'Heavy';
  readonly reason: string;
}

export interface Summarised {
  readonly overview: string;
  readonly points: ReadonlyArray<{
    readonly text: string;
    readonly sentence: number;
  }>;
  readonly chapters: ReadonlyArray<{
    readonly title: string;
    readonly sentence: number;
  }>;
}
