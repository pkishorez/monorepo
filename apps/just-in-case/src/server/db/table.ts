import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Letter, WaitDays } from '../rpc/contract/index.ts';

export const Author = EntityESchema.make('Author', 'account', {
  name: Schema.String,
  lastSeen: Schema.Finite,
  waitDays: WaitDays,
}).build();

const table = StdTable.define('vault')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

const letters = table
  .entity(Letter)
  .primary({ pk: ['account'] })
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .index('GSI1', 'byLink', { pk: ['link'], sk: ['id'] })
  .build();

const authors = table
  .entity(Author)
  .primary({ pk: ['account'] })
  .build();

export const vaultTable = StdTable.make(table, { letters, authors });
