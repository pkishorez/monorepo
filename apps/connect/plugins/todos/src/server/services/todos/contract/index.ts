import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Todo, TodoNotFound } from '../../../rpc/todos/contract/index.js';

export class Todos extends Context.Service<
  Todos,
  {
    readonly add: (title: string) => Effect.Effect<Todo>;
    readonly setDone: (
      id: string,
      done: boolean,
    ) => Effect.Effect<Todo, TodoNotFound>;
    readonly remove: (id: string) => Effect.Effect<void, TodoNotFound>;
    readonly list: Effect.Effect<ReadonlyArray<Todo>>;
    readonly watch: Stream.Stream<ReadonlyArray<Todo>>;
  }
>()('Todos/server/Todos') {}
