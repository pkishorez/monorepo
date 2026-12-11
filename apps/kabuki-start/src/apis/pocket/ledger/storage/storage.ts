import { StdTable } from '@kestack/std-toolkit/db';
import { Entry, Wallet } from '../../shared/records/index.ts';

const table = StdTable.define('pocket')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

const wallets = table
  .entity(Wallet)
  .primary({ pk: ['userId'] })
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

const entries = table
  .entity(Entry)
  .primary({ pk: ['userId'] })
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

export const pocketTable = StdTable.make(table, { wallets, entries });
