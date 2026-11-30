import { StdTable } from '@kestack/std-toolkit/db';
import { Chat, Message } from '../plugin.ts';

export const botTable = StdTable.make('bot')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

export const chatRecords = botTable
  .entity(Chat)
  .primary()
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

export const messageRecords = botTable
  .entity(Message)
  .primary({ pk: ['chat'] })
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();
