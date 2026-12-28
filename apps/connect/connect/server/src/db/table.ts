import { StdTable } from '@kestack/std-toolkit/db';
import type { StdTableService } from '@kestack/std-toolkit/db';
import { AgentRecord } from './agent.ts';

const table = StdTable.define('connect-server')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

export const connectServerTable = StdTable.make(table, {
  agents: table
    .entity(AgentRecord)
    .primary({ pk: ['list'] })
    .build(),
});

export type ConnectServerTable = StdTableService<'connect-server'>;
