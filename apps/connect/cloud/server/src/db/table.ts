import { StdTable } from '@kestack/std-toolkit/table';
import type { StdTableService } from '@kestack/std-toolkit/table';
import { ComputerRecord } from './computer.ts';
import { UserRecord } from './user.ts';

const table = StdTable.define('connect').primary('pk', 'sk').build();

export const connectTable = StdTable.make(table, {
  users: table
    .entity(UserRecord)
    .primary({ pk: ['userId'] })
    .build(),
  computers: table
    .entity(ComputerRecord)
    .primary({ pk: ['userId'] })
    .build(),
});

export type ConnectTable = StdTableService<'connect'>;
