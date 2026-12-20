import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const ReviewMark = EntityESchema.make('ReviewMark', 'markId', {
  project: Schema.String,
  source: Schema.String,
  path: Schema.String,
  hash: Schema.String,
  reviewed: Schema.Boolean,
  markedAt: Schema.Int,
}).build();
export type ReviewMark = typeof ReviewMark.Type;

export const markIdOf = (project: string, source: string, path: string) =>
  JSON.stringify([project, source, path]);
