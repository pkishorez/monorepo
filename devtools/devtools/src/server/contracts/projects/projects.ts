import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const PROJECTS_RPC_PATH = '/rpc/projects';

export const ProjectSchema = Schema.Struct({
  path: Schema.String,
  name: Schema.String,
}).annotate({
  title: 'Project',
  description: 'A git repository, by the path of its main worktree.',
});
export type Project = typeof ProjectSchema.Type;

export const WorktreeSchema = Schema.Struct({
  path: Schema.String,
  branch: Schema.NullOr(Schema.String),
  main: Schema.Boolean,
  removable: Schema.Boolean,
}).annotate({
  title: 'Worktree',
  description:
    'One checkout of a Project: its branch, or none when detached. Only one DevTools made can be removed.',
});
export type Worktree = typeof WorktreeSchema.Type;

export class ProjectRefused extends Schema.TaggedError<ProjectRefused>(
  'ProjectRefused',
)('ProjectRefused', { message: Schema.String }) {}

const At = { path: Schema.String };

export const ProjectsRpc = RpcGroup.make(
  Rpc.make('Recent', { success: Schema.Array(ProjectSchema) }),
  Rpc.make('Open', {
    payload: At,
    success: ProjectSchema,
    error: ProjectRefused,
  }),
  Rpc.make('Worktrees', {
    payload: At,
    success: Schema.Array(WorktreeSchema),
    error: ProjectRefused,
  }),
  Rpc.make('Branches', {
    payload: At,
    success: Schema.Array(Schema.String),
    error: ProjectRefused,
  }),
  Rpc.make('AddWorktree', {
    payload: { path: Schema.String, branch: Schema.String },
    success: WorktreeSchema,
    error: ProjectRefused,
  }),
  Rpc.make('RemoveWorktree', {
    payload: { path: Schema.String, worktree: Schema.String },
    error: ProjectRefused,
  }),
);
