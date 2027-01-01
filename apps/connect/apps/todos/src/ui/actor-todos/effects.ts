import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { changeFailed, Screen } from '@kestack/connect-sdk/ui';
import { AddTodo } from '../replica/index.ts';
import { Deleted } from './shape.ts';
import type { TodosShape } from './shape.ts';

type Self = SelfOf<typeof TodosShape>;

const untilBack = Effect.flatMap(Screen, ({ untilBack }) => untilBack);

export const showTitleDrawer = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'TitleClosed' }));

export const showNotSavedDrawer = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'NotSavedClosed' }));

export const showAddDialog = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'AddClosed' }));

export const add = Command.make('add', {
  args: Schema.Struct({ computerId: Schema.String, title: Schema.String }),
  run: ({ computerId, title }) =>
    AddTodo.effect
      .run({
        computerId,
        todoId: crypto.randomUUID(),
        title,
        done: false,
        createdAt: new Date().toISOString(),
      })
      .pipe(
        Effect.match({
          onSuccess: () => undefined,
          onFailure: (error) =>
            ({
              _tag: 'AddFailed',
              computerId,
              title,
              why: changeFailed(error).why,
            }) as const,
        }),
      ),
});

export const putBack = Command.make('putBack', {
  args: Schema.Struct({ deleted: Deleted }),
  run: ({ deleted }) =>
    AddTodo.effect
      .run({
        computerId: deleted.computerId,
        todoId: crypto.randomUUID(),
        ...deleted.todo,
      })
      .pipe(
        Effect.match({
          onSuccess: () => undefined,
          onFailure: (error) =>
            ({
              _tag: 'UndoFailed',
              deleted,
              why: changeFailed(error).why,
            }) as const,
        }),
      ),
});
