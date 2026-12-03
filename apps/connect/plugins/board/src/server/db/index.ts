import type { StdTableService } from '@kestack/std-toolkit/db';

export { boardTable } from './table.ts';
export { CardRecord } from './card.ts';

export type BoardTable = StdTableService<'board'>;
