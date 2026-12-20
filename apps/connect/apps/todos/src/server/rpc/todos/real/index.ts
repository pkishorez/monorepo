import { Effect, Stream } from 'effect';
import { changesAfter, liveChanges } from '@kestack/connect-sdk/server';
import type { ChangeFeed } from '@kestack/connect-sdk/server';
import { todosTable } from '../../../db/index.ts';
import { INBOX, Refused, TodosContract } from '../contract/index.ts';
import type { Todo } from '../contract/index.ts';

const { todos } = todosTable.entities;

const refused = (error: { readonly message?: string; readonly _tag: string }) =>
  new Refused({
    why:
      error.message === undefined || error.message === ''
        ? error._tag
        : `${error._tag}: ${error.message}`,
  });

const inbox = {
  page: (after: string | null) =>
    todos.query('byUpdate', {
      pk: { list: INBOX },
      '>': after === null ? null : { _u: after },
    }),
  notices: todos.subscribe({ list: INBOX }),
} satisfies ChangeFeed<Todo, unknown, unknown>;

export const handlersForTodosUi = TodosContract.toLayer({
  TodosAfter: ({ after }) =>
    changesAfter(inbox, after).pipe(Effect.mapError(refused)),
  Todos: ({ after }) =>
    liveChanges(inbox, after).pipe(Stream.mapError(refused)),
  AddTodo: ({ todoId, title, createdAt }) =>
    todos
      .insert({ todoId, list: INBOX, title, done: false, createdAt })
      .pipe(Effect.mapError(refused)),
  UpdateTodo: ({ todoId, ...changes }) =>
    todos
      .getAndUpdate({ list: INBOX, todoId }, changes)
      .pipe(Effect.mapError(refused)),
  DeleteTodo: ({ todoId }) =>
    todos.delete({ list: INBOX, todoId }).pipe(Effect.mapError(refused)),
});
