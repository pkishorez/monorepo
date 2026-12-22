import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const WORKBENCH_RPC_PATH = '/rpc/workbench';

export const Worktree = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  path: Schema.String,
  hasWorkbench: Schema.Boolean,
});

export const Project = Schema.Struct({
  id: Schema.String,
  path: Schema.String,
  worktrees: Schema.Array(Worktree),
  problem: Schema.NullOr(Schema.String),
});

export const App = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  group: Schema.NullOr(Schema.String),
  ways: Schema.Array(Schema.String),
  instances: Schema.Literals(['one-per-worktree', 'many-per-worktree']),
  serves: Schema.Boolean,
  uses: Schema.Array(Schema.String),
  data: Schema.NullOr(Schema.String),
});

export const Instance = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  worktree: Schema.String,
  name: Schema.String,
  app: Schema.String,
  way: Schema.NullOr(Schema.String),
  status: Schema.Literals(['Stopped', 'Starting', 'Running', 'Failed']),
  output: Schema.String,
});

export const InstancesChange = Schema.Struct({
  added: Schema.Array(Instance),
  changed: Schema.Array(Instance),
  removed: Schema.Array(Schema.String),
});

export const Folder = Schema.Struct({
  name: Schema.String,
  path: Schema.String,
  kind: Schema.Union([
    Schema.TaggedStruct('Plain', {}),
    Schema.TaggedStruct('Repository', {}),
    Schema.TaggedStruct('WorktreeFolder', {}),
    Schema.TaggedStruct('WithWorkbench', {
      worktrees: Schema.Array(Schema.String),
    }),
  ]),
});

export const FolderList = Schema.Struct({
  path: Schema.String,
  home: Schema.String,
  parent: Schema.NullOr(Schema.String),
  folders: Schema.Array(Folder),
});

export class NotAProject extends Schema.TaggedError<NotAProject>()(
  'NotAProject',
  { path: Schema.String, message: Schema.String },
) {}

export class WorkbenchUnreadable extends Schema.TaggedError<WorkbenchUnreadable>()(
  'WorkbenchUnreadable',
  { file: Schema.String, message: Schema.String },
) {}

export class FolderUnreadable extends Schema.TaggedError<FolderUnreadable>()(
  'FolderUnreadable',
  { path: Schema.String, message: Schema.String },
) {}

export const WorkbenchRpcs = RpcGroup.make(
  Rpc.make('projects', { success: Schema.Array(Project) }),
  Rpc.make('addProject', {
    payload: { folder: Schema.String },
    success: Project,
    error: NotAProject,
  }),
  Rpc.make('removeProject', { payload: { id: Schema.String } }),
  Rpc.make('apps', {
    payload: { project: Schema.String, worktree: Schema.String },
    success: Schema.Array(App),
    error: WorkbenchUnreadable,
  }),
  Rpc.make('folders', {
    payload: { path: Schema.NullOr(Schema.String) },
    success: FolderList,
    error: FolderUnreadable,
  }),
);

export type Project = typeof Project.Type;
export type Worktree = typeof Worktree.Type;
export type App = typeof App.Type;
export type Instance = typeof Instance.Type;
export type InstancesChange = typeof InstancesChange.Type;
export type Folder = typeof Folder.Type;
export type FolderList = typeof FolderList.Type;
