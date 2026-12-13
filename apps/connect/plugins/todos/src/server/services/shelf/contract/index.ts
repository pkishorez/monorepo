import { Context, type Effect } from 'effect';
import type { Todo } from '../../../../actions.ts';

export class Shelf extends Context.Service<
  Shelf,
  {
    readonly load: Effect.Effect<ReadonlyArray<Todo>>;
    readonly write: (
      before: ReadonlyArray<Todo>,
      after: ReadonlyArray<Todo>,
    ) => Effect.Effect<void>;
  }
>()('Todos/server/Shelf') {}
