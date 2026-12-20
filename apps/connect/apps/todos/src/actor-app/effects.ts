import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { AddTodo } from '../replica/index.ts';

export const add = Command.make('add', {
  args: Schema.Struct({ title: Schema.String }),
  run: ({ title }) =>
    AddTodo.effect
      .run({
        todoId: crypto.randomUUID(),
        title,
        createdAt: new Date().toISOString(),
      })
      .pipe(Effect.ignore),
});
