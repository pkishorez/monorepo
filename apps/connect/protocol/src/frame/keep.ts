import { Schema } from 'effect';

export const KEEP_HASH = '#keep';

export const KeepAnswer = Schema.Union([
  Schema.TaggedStruct('Kept', {}),
  Schema.TaggedStruct('KeepFailed', { why: Schema.String }),
]);
export type KeepAnswer = typeof KeepAnswer.Type;
