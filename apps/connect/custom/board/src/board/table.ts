import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Column } from '../plugin.ts';

export const SHELF = 'board';

const CardRecord = EntityESchema.make('Card', 'id', {
  shelf: Schema.String,
  title: Schema.String,
  column: Column,
  rank: Schema.Finite,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
}).build();

export const boardTable = StdTable.make('board').primary('pk', 'sk').build();

export const cardRecords = boardTable
  .entity(CardRecord)
  .primary({ pk: ['shelf'] })
  .build();
