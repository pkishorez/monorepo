import { StdTable } from '@kestack/std-toolkit/table';
import type { StdTableService } from '@kestack/std-toolkit/table';
import { AgentRecord } from './agent.ts';
import { ChatRecord } from './chat.ts';
import { MemoryRecord } from './memory.ts';
import { MessageRecord } from './message.ts';
import { ScheduleRecord } from './schedule.ts';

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
  schedules: table
    .entity(ScheduleRecord)
    .primary({ pk: ['list'] })
    .build(),
  memories: table
    .entity(MemoryRecord)
    .primary({ pk: ['list'] })
    .build(),
});

export type ConnectServerTable = StdTableService<'connect-server'>;
