import { Context, type Effect, type Stream } from 'effect';
import type { Todo, TodoNotFound } from '../../../../plugin.ts';

export class Todos extends Context.Service<Todos, TodosService>()(
  'Todos/server/Todos',
) {}

export interface TodosService {
  readonly list: Effect.Effect<ReadonlyArray<Todo>>;
  readonly watch: Stream.Stream<ReadonlyArray<Todo>>;
  readonly add: (title: string) => Effect.Effect<Todo>;
  readonly setDone: (
    id: string,
    done: boolean,
  ) => Effect.Effect<Todo, TodoNotFound>;
  readonly remove: (id: string) => Effect.Effect<void, TodoNotFound>;
}
