import type { StdTableService } from '@kestack/std-toolkit/db';

export { videoTable } from './table.ts';
export { Detail, LogLine, Video } from '../../plugin.ts';

export type VideoTable = StdTableService<'video'>;
