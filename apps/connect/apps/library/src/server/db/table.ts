import { StdTable } from '@kestack/std-toolkit/table';
import { Video } from '../rpc/library/contract/index.ts';

const table = StdTable.define('library')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

export const libraryTable = StdTable.make(table, {
  videos: table
    .entity(Video)
    .primary({ pk: ['list'] })
    .index('LSI1', 'byUpdate', { sk: ['_u'] })
    .build(),
});
