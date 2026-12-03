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

const table = StdTable.define('board').primary('pk', 'sk').build();

const cards = table
  .entity(CardRecord)
  .primary({ pk: ['shelf'] })
  .build();

export const boardTable = StdTable.make(table, { cards });
