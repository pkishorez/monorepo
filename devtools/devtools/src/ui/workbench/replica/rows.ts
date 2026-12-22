import { Schema } from 'effect';

const WorkbenchApp = Schema.Struct({
  name: Schema.String,
  group: Schema.NullOr(Schema.String),
  ways: Schema.Array(Schema.String),
  instances: Schema.Literals(['one-per-worktree', 'many-per-worktree']),
  serves: Schema.Boolean,
  uses: Schema.Array(Schema.String),
  data: Schema.NullOr(Schema.String),
});

export type WorkbenchApp = typeof WorkbenchApp.Type;

export const WorkbenchProject = Schema.Struct({
  id: Schema.String,
  worktrees: Schema.Array(
    Schema.Struct({ id: Schema.String, branch: Schema.String }),
  ),
  apps: Schema.Array(WorkbenchApp),
});

export type WorkbenchProject = typeof WorkbenchProject.Type;

export const WorkbenchInstance = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  worktree: Schema.String,
  name: Schema.String,
  app: Schema.String,
  way: Schema.NullOr(Schema.String),
  status: Schema.Literals(['Stopped', 'Starting', 'Running', 'Failed']),
  output: Schema.String,
});

export type WorkbenchInstance = typeof WorkbenchInstance.Type;
