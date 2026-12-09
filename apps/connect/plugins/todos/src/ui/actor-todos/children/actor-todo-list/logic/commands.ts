import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { atOf, PluginUi } from '@kestack/connect-plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import {
  AddArgs,
  PICKED_KEY,
  rowIdOf,
  TodoArgs,
  TodosReplica,
  wireOf,
} from './shared/index.ts';

type Args = typeof TodoArgs.Type;

const clientAt = (place: string) =>
  Effect.flatMap(PluginUi.rpc(TodosPlugin), (rpc) => rpc.need(atOf(place)));

const Add = Replica.mutation('AddTodo', {
  uses: [TodosReplica],
  optimistic: ({ place, title, pending }: typeof AddArgs.Type) =>
    TodosReplica.at().todos.insert({
      id: rowIdOf(place, pending),
      place,
      todo: pending,
      title: title.trim(),
      done: false,
      createdAt: Date.now(),
    }),
  run: ({ place, title }) =>
    Effect.gen(function* () {
      const todos = yield* clientAt(place);
      const kept = yield* todos.Add({ title });
      return [yield* wireOf(place, kept)];
    }).pipe(Effect.scoped),
});

const Mark = Replica.mutation('MarkTodo', {
  uses: [TodosReplica],
  optimistic: ({ place, todo }: Args) =>
    TodosReplica.at().todos.update(rowIdOf(place, todo.id), (draft) => {
      draft.done = todo.done;
    }),
  run: ({ place, todo }) =>
    Effect.gen(function* () {
      const todos = yield* clientAt(place);
      const kept = yield* todos.SetDone({ id: todo.id, done: todo.done });
      return [yield* wireOf(place, kept)];
    }).pipe(Effect.scoped),
});

const Remove = Replica.mutation('RemoveTodo', {
  uses: [TodosReplica],
  optimistic: ({ place, todo }: Args) =>
    TodosReplica.at().todos.delete(rowIdOf(place, todo.id)),
  run: ({ place, todo }) =>
    Effect.gen(function* () {
      const todos = yield* clientAt(place);
      yield* todos.Remove({ id: todo.id });
      return [yield* wireOf(place, todo, true)];
    }).pipe(Effect.scoped),
});

const failedOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  return typeof error === 'object' &&
    error !== null &&
    '_tag' in error &&
    error._tag === 'TodoNotFound'
    ? 'That to-do is already gone.'
    : 'Couldn’t reach that Computer, so nothing changed. Try again.';
};

export const add = Command.make('add', {
  args: AddArgs,
  run: (args) =>
    Effect.map(Effect.exit(Add(args)), (exit) => ({
      _tag: 'Added' as const,
      failed: failedOf(exit),
    })),
});

const ended = (exit: Exit.Exit<unknown, unknown>) => ({
  _tag: 'Ended' as const,
  failed: failedOf(exit),
});

export const mark = Command.make('mark', {
  args: TodoArgs,
  run: (args) => Effect.map(Effect.exit(Mark(args)), ended),
});

export const remove = Command.make('remove', {
  args: TodoArgs,
  run: (args) => Effect.map(Effect.exit(Remove(args)), ended),
});

export const remember = Command.make('remember', {
  args: Schema.Struct({ place: Schema.String }),
  run: ({ place }) =>
    Effect.sync(() => {
      try {
        globalThis.localStorage?.setItem(PICKED_KEY, place);
      } catch {
        return;
      }
    }),
});
