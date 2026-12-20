import { Context } from 'effect';
import type { Effect } from 'effect';

import type { ReviewMark } from '../../../db/index.js';
import type { Mark, ReviewsFailed } from '../../../rpc/contract/index.js';

export class Reviews extends Context.Service<Reviews, ReviewsShape>()(
  'Devtools/server/Reviews',
) {}

export type Marked = typeof ReviewMark.entity.Type;

export interface ReviewsShape {
  readonly list: (
    project: string,
    source: string,
  ) => Effect.Effect<ReadonlyArray<Marked>, ReviewsFailed>;
  readonly set: (
    project: string,
    source: string,
    marks: ReadonlyArray<Mark>,
  ) => Effect.Effect<ReadonlyArray<Marked>, ReviewsFailed>;
}
