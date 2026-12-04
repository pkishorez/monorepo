import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const ResumeRecord = EntityESchema.make('Resume', 'chat', {
  session: Schema.String,
}).build();
