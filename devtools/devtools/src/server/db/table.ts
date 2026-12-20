import { StdTable } from '@kestack/std-toolkit/db';

import { ReviewMark } from './review-mark.js';

const definition = StdTable.define('devtools').primary('pk', 'sk').build();

const marks = definition
  .entity(ReviewMark)
  .primary({ pk: ['project', 'source'] })
  .build();

export const devtoolsTable = StdTable.make(definition, { marks });
