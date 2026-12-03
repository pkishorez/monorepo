import type { StdTableService } from '@kestack/std-toolkit/db';

export { cloudTable } from './table.js';
export { ConnectionRecord } from './connection.js';

export type CloudTable = StdTableService<'connections'>;
