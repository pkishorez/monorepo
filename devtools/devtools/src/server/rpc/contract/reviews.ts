import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { ReviewMark } from '../../db/index.js';

export const MarkSchema = Schema.Struct({
  path: Schema.String,
  hash: Schema.String,
  reviewed: Schema.Boolean,
}).annotate({
  title: 'Mark',
  description:
    'A file of a review I marked, or only saw: its path, the hash of its contents now, and whether I reviewed it.',
});
export type Mark = typeof MarkSchema.Type;

export const ReviewMarksSchema = Schema.Array(ReviewMark.entity);
export type ReviewMarks = typeof ReviewMarksSchema.Type;

export { ReviewMark };

export class ReviewsFailed extends Schema.TaggedError<ReviewsFailed>(
  'ReviewsFailed',
)('ReviewsFailed', { message: Schema.String }) {}

const Review = { project: Schema.String, source: Schema.String };

export const ReviewsRpc = RpcGroup.make(
  Rpc.make('ListReviewed', {
    payload: Review,
    success: ReviewMarksSchema,
    error: ReviewsFailed,
  }),
  Rpc.make('SetReviewed', {
    payload: { ...Review, marks: Schema.Array(MarkSchema) },
    success: ReviewMarksSchema,
    error: ReviewsFailed,
  }),
);

export type FileReview = 'reviewed' | 'changed' | 'new' | 'unreviewed';

export interface Progress {
  readonly total: number;
  readonly reviewed: number;
  readonly changed: number;
  readonly fresh: number;
  readonly states: ReadonlyMap<string, FileReview>;
}

export const progressOf = (
  files: ReadonlyArray<{ readonly path: string; readonly hash: string }>,
  marks: ReadonlyArray<{
    readonly path: string;
    readonly hash: string;
    readonly reviewed: boolean;
  }>,
): Progress => {
  const byPath = new Map(marks.map((mark) => [mark.path, mark]));
  const started = marks.length > 0;
  const states = new Map(
    files.map(({ path, hash }): [string, FileReview] => {
      const mark = byPath.get(path);
      return [
        path,
        mark === undefined
          ? started
            ? 'new'
            : 'unreviewed'
          : !mark.reviewed
            ? 'unreviewed'
            : mark.hash === hash
              ? 'reviewed'
              : 'changed',
      ];
    }),
  );
  const count = (state: FileReview) =>
    [...states.values()].filter((one) => one === state).length;
  return {
    total: files.length,
    reviewed: count('reviewed'),
    changed: count('changed'),
    fresh: count('new'),
    states,
  };
};

export const marksOf = (
  files: ReadonlyArray<{ readonly path: string; readonly hash: string }>,
  marked: ReadonlyArray<{ readonly path: string }>,
  paths: ReadonlyArray<string>,
  reviewed: boolean,
): ReadonlyArray<Mark> => {
  const chosen = new Set(paths);
  const seen = new Set(marked.map(({ path }) => path));
  return files.flatMap(({ path, hash }) =>
    chosen.has(path)
      ? [{ path, hash, reviewed }]
      : seen.has(path)
        ? []
        : [{ path, hash, reviewed: false }],
  );
};
