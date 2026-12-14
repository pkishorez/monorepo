import { Context, Data, type Effect } from 'effect';

export class JudgeAway extends Data.TaggedError('JudgeAway')<{
  readonly why: string;
}> {}

export class Judge extends Context.Service<
  Judge,
  {
    readonly ask: (prompt: string) => Effect.Effect<string, JudgeAway>;
  }
>()('Library/server/Judge') {}
