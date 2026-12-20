import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const ProjectSchema = Schema.Struct({
  id: Schema.String,
  folder: Schema.String,
  path: Schema.String,
  name: Schema.String,
  found: Schema.Boolean,
  worktrees: Schema.Number,
}).annotate({
  title: 'Project',
  description:
    'A git repository DevTools keeps, by the folder of its main checkout, also given as a path that starts with ~ in the home folder: its name, whether that folder is still there, and how many worktrees it has.',
});
export type Project = typeof ProjectSchema.Type;

export const WorktreeSchema = Schema.Struct({
  name: Schema.String,
  folder: Schema.String,
  path: Schema.String,
  branch: Schema.NullOr(Schema.String),
  main: Schema.Boolean,
}).annotate({
  title: 'Worktree',
  description:
    'One checkout of a repository: the main one, or a linked worktree wherever it is on disk, with its branch.',
});
export type Worktree = typeof WorktreeSchema.Type;

export const PackageSchema = Schema.Struct({
  name: Schema.String,
  path: Schema.String,
  folder: Schema.String,
  fakeApp: Schema.Boolean,
}).annotate({
  title: 'Package',
  description:
    'A workspace package of a worktree: its name, its path in the repository, and whether it is a Fake App, with a build:fake script.',
});
export type Package = typeof PackageSchema.Type;

export const FolderSchema = Schema.Struct({
  name: Schema.String,
  path: Schema.String,
  hidden: Schema.Boolean,
  repository: Schema.Boolean,
});
export type Folder = typeof FolderSchema.Type;

export const FolderListSchema = Schema.Struct({
  path: Schema.String,
  parent: Schema.NullOr(Schema.String),
  repository: Schema.NullOr(
    Schema.Struct({ name: Schema.String, worktrees: Schema.Number }),
  ),
  folders: Schema.Array(FolderSchema),
}).annotate({
  title: 'Folder list',
  description:
    'The folders in a folder, and whether it is the top folder of a git repository. Paths in the home folder start with ~.',
});
export type FolderList = typeof FolderListSchema.Type;

export const WorktreesSchema = Schema.Struct({
  worktrees: Schema.Array(WorktreeSchema),
});
export type Worktrees = typeof WorktreesSchema.Type;

export const PackagesSchema = Schema.Struct({
  packages: Schema.Array(PackageSchema),
});
export type Packages = typeof PackagesSchema.Type;

export class FolderRefused extends Schema.TaggedError<FolderRefused>(
  'FolderRefused',
)('FolderRefused', { message: Schema.String }) {}

export const ProjectsRpc = RpcGroup.make(
  Rpc.make('ListFolders', {
    payload: { path: Schema.String },
    success: FolderListSchema,
    error: FolderRefused,
  }),
  Rpc.make('AddProject', {
    payload: { folder: Schema.String },
    success: ProjectSchema,
    error: FolderRefused,
  }),
  Rpc.make('RemoveProject', {
    payload: { id: Schema.String },
  }),
  Rpc.make('ListWorktrees', {
    payload: { folder: Schema.String },
    success: WorktreesSchema,
    error: FolderRefused,
  }),
  Rpc.make('ListPackages', {
    payload: { folder: Schema.String },
    success: PackagesSchema,
    error: FolderRefused,
  }),
);
