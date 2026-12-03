import { StdTable } from '@kestack/std-toolkit/db';
import { ConnectionRecord } from './connection.js';

const table = StdTable.define('connections')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

const connections = table
  .entity(ConnectionRecord)
  .primary({ pk: ['id'] })
  .index('GSI1', 'byOwner', { pk: ['userId'], sk: ['id'] })
  .build();

export const cloudTable = StdTable.make(table, { connections });
