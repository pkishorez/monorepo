import { Context, Duration, Effect, Layer, Stream } from 'effect';
import { Runtime, Stopped } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import { Plugin } from '@kestack/connect-plugin/server';
import type { Todo } from '../actions.ts';
import { TodosPlugin } from '../plugin.ts';
import { Todos } from './actor-todos/index.ts';
import { shelf } from './services/shelf/real/index.ts';

const ANSWER_WITHIN = Duration.seconds(30);

class TodoList extends Context.Service<
  TodoList,
  {
    readonly todos: LiveInstance<typeof Todos>;
    readonly changes: Stream.Stream<ReadonlyArray<Todo>>;
  }
>()('Todos/server/TodoList') {}

const opened = Layer.effect(
  TodoList,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its to-dos');
    const runtime = yield* Runtime.scoped(Todos, {
      layer: Layer.succeedContext(yield* Layer.build(shelf)),
    });
    return {
      todos: runtime.root,
      changes: Stream.unwrap(
        Effect.map(runtime.changes, Stream.fromQueue),
      ).pipe(
        Stream.filter(({ root }) => root._tag !== 'Recovering'),
        Stream.map(({ root }) => root.model.saved),
        Stream.changes,
      ),
    };
  }),
);

const bounded = <A, E>(
  effect: Effect.Effect<A, E | Stopped>,
): Effect.Effect<A, Exclude<E, Stopped>> =>
  effect.pipe(
    Effect.timeoutOrElse({
      duration: ANSWER_WITHIN,
      orElse: () => Effect.die(new Error('The to-dos did not answer in time')),
    }),
    Effect.catchIf(
      (error): error is Stopped => error instanceof Stopped,
      (stopped) => Effect.die(stopped),
    ),
  ) as Effect.Effect<A, Exclude<E, Stopped>>;

const asked = <A, E>(
  ask: (todos: LiveInstance<typeof Todos>) => Effect.Effect<A, E | Stopped>,
) => Effect.flatMap(TodoList, ({ todos }) => bounded(ask(todos)));

const listed = Effect.flatMap(TodoList, ({ todos }) =>
  Effect.map(
    bounded(todos.until((now) => now._tag !== 'Recovering')),
    (now) => now.model.saved,
  ),
);

export default Plugin.server(TodosPlugin, {
  layer: opened,
  handlers: {
    list_todos: () => Effect.map(listed, (todos) => ({ todos })),
    add_todo: ({ title }) => asked((todos) => todos.operations.add({ title })),
    set_done: ({ id, done }) =>
      asked((todos) => todos.operations.mark({ id, done })),
    remove_todo: ({ id }) =>
      Effect.map(
        asked((todos) => todos.operations.remove({ id })),
        (removed) => ({ removed }),
      ),
    clear_done: () =>
      Effect.map(
        asked((todos) => todos.operations.clear({})),
        (cleared) => ({ cleared }),
      ),
    watch: () => Stream.unwrap(Effect.map(TodoList, ({ changes }) => changes)),
  },
});
