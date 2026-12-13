import { Context, Data, type Effect } from 'effect';
import type { Todo } from '../../../../actions.ts';

export class ShelfFailed extends Data.TaggedError('ShelfFailed')<{
  readonly why: string;
}> {}

export class Shelf extends Context.Service<
  Shelf,
  {
    readonly load: Effect.Effect<ReadonlyArray<Todo>, ShelfFailed>;
    readonly write: (
      before: ReadonlyArray<Todo>,
      after: ReadonlyArray<Todo>,
    ) => Effect.Effect<void, ShelfFailed>;
  }
>()('Todos/server/Shelf') {}
