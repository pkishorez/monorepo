import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const NoteRecord = EntityESchema.make('Note', 'id', {
  shelf: Schema.String,
  title: Schema.String,
  body: Schema.String,
  pinned: Schema.Boolean,
  version: Schema.Finite,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
}).build();
