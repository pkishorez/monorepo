import type { StdTableService } from '@kestack/std-toolkit/db';

export { seedVideos } from './seed.ts';
export { videoTable } from './table.ts';
export { Detail, LogLine, Video } from '../../contract/index.ts';

export type { SeedVideo } from './seed.ts';
export type VideoTable = StdTableService<'video'>;
