import { StdTable } from '@kestack/std-toolkit/db';
import { Chat, Message } from '../plugin.ts';

const table = StdTable.define('bot')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

const chats = table
  .entity(Chat)
  .primary()
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

const messages = table
  .entity(Message)
  .primary({ pk: ['chat'] })
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

export const botTable = StdTable.make(table, { chats, messages });
