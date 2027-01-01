import { Effect } from 'effect';
import { appHandlersLayer } from '@kestack/connect-sdk/server';
import { todosTable } from '../../../db/index.ts';
import { INBOX, Refused, TodosContract } from '../contract/index.ts';

const { todos } = todosTable.entities;

const refused = (error: { readonly message?: string; readonly _tag: string }) =>
  new Refused({
    why:
      error.message === undefined || error.message === ''
        ? error._tag
        : `${error._tag}: ${error.message}`,
  });

const titled = <A, E, R>(
  title: string | undefined,
  work: Effect.Effect<A, E, R>,
) =>
  title?.trim() === ''
    ? Effect.fail(new Refused({ why: 'A todo needs a title' }))
    : work;

export const todosHandlersLayer = appHandlersLayer(TodosContract, {
  Todos: {
    page: (after) =>
      todos
        .query('byUpdate', {
          pk: { list: INBOX },
          '>': after === null ? null : { _u: after },
        })
        .pipe(Effect.mapError(refused)),
    notices: todos.subscribe({ list: INBOX }),
  },
  AddTodo: ({ todoId, title, done, createdAt }) =>
    titled(
      title,
      todos.insert({ todoId, list: INBOX, title, done, createdAt }).pipe(
        Effect.catch((error) =>
          todos
            .get({ list: INBOX, todoId })
            .pipe(
              Effect.flatMap((there) =>
                there === null ? Effect.fail(error) : Effect.succeed(there),
              ),
            ),
        ),
        Effect.mapError(refused),
      ),
    ),
  UpdateTodo: ({ todoId, ...changes }) =>
    titled(
      changes.title,
      todos
        .getAndUpdate({ list: INBOX, todoId }, changes)
        .pipe(Effect.mapError(refused)),
    ),
  DeleteTodo: ({ todoId }) =>
    todos.delete({ list: INBOX, todoId }).pipe(Effect.mapError(refused)),
});
