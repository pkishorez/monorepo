import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const TodoRecord = EntityESchema.make('Todo', 'id', {
  list: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
  createdAt: Schema.Finite,
}).build();
