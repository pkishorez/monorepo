import { StdTable } from '@kestack/std-toolkit/db';
import { CardRecord } from './card.ts';

const table = StdTable.define('board').primary('pk', 'sk').build();

const cards = table
  .entity(CardRecord)
  .primary({ pk: ['shelf'] })
  .build();

export const boardTable = StdTable.make(table, { cards });
