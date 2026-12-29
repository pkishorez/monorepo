import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const MemoryRecord = EntityESchema.make('Memory', 'memoryId', {
  list: Schema.Literal('all'),
  text: Schema.String,
  addedAt: Schema.Finite,
  removedAt: Schema.NullOr(Schema.Finite),
}).build();

export type MemoryRecord = typeof MemoryRecord.Type;
