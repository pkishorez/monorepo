import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Column } from '../../contract/index.ts';

export const CardRecord = EntityESchema.make('Card', 'id', {
  shelf: Schema.String,
  title: Schema.String,
  column: Column,
  rank: Schema.Finite,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
}).build();
