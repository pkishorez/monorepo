import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const HabitRecord = EntityESchema.make('Habit', 'id', {
  shelf: Schema.String,
  name: Schema.String,
  createdAt: Schema.Finite,
}).build();
