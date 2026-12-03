import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const Writer = Schema.Literals([
  'claude',
  'codex',
  'antigravity',
  'code',
]);
export type Writer = typeof Writer.Type;

export const RawRecord = EntityESchema.make('RawRecord', 'id', {
  session: Schema.String,
  writer: Writer,
  record: Schema.String,
  at: Schema.Finite,
}).build();
export type RawRecord = typeof RawRecord.Type;
