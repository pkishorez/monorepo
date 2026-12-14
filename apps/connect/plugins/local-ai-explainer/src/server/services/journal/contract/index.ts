import { Context, Data, type Effect } from 'effect';
import type { Entry } from '../../../../actions.ts';

export class JournalFailed extends Data.TaggedError('JournalFailed')<{
  readonly why: string;
}> {}

export class Journal extends Context.Service<
  Journal,
  {
    readonly load: Effect.Effect<ReadonlyArray<Entry>>;
    readonly save: (
      entry: Entry,
      write: 'insert' | 'update',
    ) => Effect.Effect<void, JournalFailed>;
  }
>()('Director/server/Journal') {}
