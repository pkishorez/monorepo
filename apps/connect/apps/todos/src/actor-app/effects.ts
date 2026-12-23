import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { AddTodo } from '../replica/index.ts';
import { changeFailed } from './shared/index.ts';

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
          onFailure: changeFailed,
        }),
      ),
});
