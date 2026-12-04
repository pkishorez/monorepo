import { StdTable } from '@kestack/std-toolkit/db';
import { Detail, LogLine, Video } from '../../contract/index.ts';

const definition = StdTable.define('video')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

const videos = definition
  .entity(Video)
  .primary()
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

const details = definition.entity(Detail).primary().build();

const logs = definition
  .entity(LogLine)
  .primary({ pk: ['video'] })
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

export const videoTable = StdTable.make(definition, { videos, details, logs });
