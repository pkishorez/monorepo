import { StdTable } from '@kestack/std-toolkit/db';

export const cloudTable = StdTable.make('connections')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();
