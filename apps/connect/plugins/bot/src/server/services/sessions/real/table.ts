import { StdTable } from '@kestack/std-toolkit/db';
import { Message, Session } from '../../../rpc/bot/contract/index.js';

export const botTable = StdTable.make('bot')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

export const sessionRecords = botTable
  .entity(Session)
  .primary()
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

export const messageRecords = botTable
  .entity(Message)
  .primary({ pk: ['session'] })
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();
