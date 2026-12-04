import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const CheckRecord = EntityESchema.make('Check', 'day', {
  habit: Schema.String,
}).build();
