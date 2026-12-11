import { StdTable } from '@kestack/std-toolkit/db';
import { SQLite, type SQLiteDriver } from '@kestack/std-toolkit/db/sqlite';
import {
  LogEntitySchema,
  SpanEntitySchema,
} from '../../../rpc/telemetry/contract/index.js';

const table = StdTable.define('lotel')
  .primary('pk', 'sk')
  .gsi('timeline', 'timelinePk', 'timelineSk')
  .gsi('span-trace', 'spanTracePk', 'spanTraceSk')
  .gsi('trace', 'tracePk', 'traceSk')
  .build();

const spans = table
  .entity(SpanEntitySchema)
  .primary({ pk: ['traceId'] })
  .index('timeline', 'timeline', { pk: [] })
  .index('span-trace', 'byTrace', { pk: ['traceId'] })
  .build();

const logs = table
  .entity(LogEntitySchema)
  .primary()
  .index('timeline', 'timeline', { pk: [] })
  .index('trace', 'byTrace', { pk: ['traceId'] })
  .build();

const lotel = StdTable.make(table, { spans, logs });

export const makeSqliteEntities = (database: SQLiteDriver) => {
  const bound = SQLite.bind(lotel, {
    database,
    tableName: 'lotel_data',
    mode: 'disposable',
  });
  return {
    table: lotel,
    spans: lotel.entities.spans,
    logs: lotel.entities.logs,
    layer: bound.layer,
    setup: bound.setup,
  };
};
