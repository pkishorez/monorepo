import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { changeFailed, FullScreen } from '@kestack/connect-sdk/ui';
import { AddTodo } from '../replica/index.ts';
import type { TodosShape } from './shape.ts';

type Self = SelfOf<typeof TodosShape>;

const untilBack = Effect.flatMap(FullScreen, (screen) => screen.untilBack);

export const showTitleDrawer = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'TitleClosed' }));

export const showAddDialog = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'AddClosed' }));

export const showDeleteQuestion = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'DeleteClosed' }));

export const add = Command.make('add', {
  args: Schema.Struct({ computerId: Schema.String, title: Schema.String }),
  run: ({ computerId, title }) =>
    AddTodo.effect
      .run({
        computerId,
        todoId: crypto.randomUUID(),
        title,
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
