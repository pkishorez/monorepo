import { Actor } from '@kestack/kabuki';
import { Schema } from 'effect';
import { Studio } from '../../../../../services/studio/contract/index.ts';
export const JobShape = Actor.define('ProductionJob', {
  description: 'Own one generation attempt until completion or interruption',
  requires: [Studio],
  input: { id: Schema.String },
  model: { id: Schema.String },
  message: { Settled: {} },
  emits: { Finished: {} },
});
