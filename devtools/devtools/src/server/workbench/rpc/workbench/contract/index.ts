import { Schema } from 'effect';

export const Project = Schema.Struct({
  path: Schema.String,
  name: Schema.String,
});

export const Worktree = Schema.Struct({
  path: Schema.String,
  branch: Schema.NullOr(Schema.String),
  workbenches: Schema.Array(Schema.String),
});

export class NotAProject extends Schema.TaggedError<NotAProject>()(
  'NotAProject',
  { path: Schema.String, message: Schema.String },
) {}

export class WorkbenchUnreadable extends Schema.TaggedError<WorkbenchUnreadable>()(
  'WorkbenchUnreadable',
  { file: Schema.String, message: Schema.String },
) {}

export type Project = typeof Project.Type;
export type Worktree = typeof Worktree.Type;
