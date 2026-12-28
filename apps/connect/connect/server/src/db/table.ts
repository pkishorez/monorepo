import { StdTable } from '@kestack/std-toolkit/db';
import type { StdTableService } from '@kestack/std-toolkit/db';
import { AgentRecord } from './agent.ts';
import { ChatRecord } from './chat.ts';
import { MessageRecord } from './message.ts';

const table = StdTable.define('connect-server')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

export const connectServerTable = StdTable.make(table, {
  agents: table
    .entity(AgentRecord)
    .primary({ pk: ['list'] })
    .build(),
  chats: table
    .entity(ChatRecord)
    .primary({ pk: ['list'] })
    .build(),
  messages: table
    .entity(MessageRecord)
    .primary({ pk: ['chatId'] })
    .build(),
});

export type ConnectServerTable = StdTableService<'connect-server'>;
