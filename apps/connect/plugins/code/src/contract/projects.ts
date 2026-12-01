import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  FolderExists,
  FolderNotFound,
  FolderUnreadable,
  InvalidFolderName,
  OutsideHome,
  ProjectNotFound,
} from './errors.ts';

export const Project = EntityESchema.make('Project', 'id', {
  path: Schema.String,
  name: Schema.String,
  createdAt: Schema.Finite,
}).build();
export type Project = typeof Project.Type;

export const Folder = Schema.Struct({
  name: Schema.String,
  hidden: Schema.Boolean,
});

export const FolderListing = Schema.Struct({
  path: Schema.String,
  parent: Schema.NullOr(Schema.String),
  folders: Schema.Array(Folder),
  truncated: Schema.Boolean,
});
export type FolderListing = typeof FolderListing.Type;

export const Branch = Schema.Struct({
  name: Schema.String,
  remote: Schema.Boolean,
  worktree: Schema.NullOr(Schema.String),
  sessions: Schema.Array(Schema.String),
});
export type Branch = typeof Branch.Type;

export const Branches = Schema.Union([
  Schema.TaggedStruct('NotGit', {}),
  Schema.TaggedStruct('Git', {
    home: Schema.String,
    current: Schema.NullOr(Schema.String),
    empty: Schema.Boolean,
    changed: Schema.Boolean,
    running: Schema.Array(Schema.String),
    idle: Schema.Array(Schema.String),
    branches: Schema.Array(Branch),
  }),
]);
export type Branches = typeof Branches.Type;

export const Where = Schema.Union([
  Schema.TaggedStruct('Here', {}),
  Schema.TaggedStruct('Branch', {
    branch: Schema.String,
    worktree: Schema.Boolean,
  }),
  Schema.TaggedStruct('NewBranch', {
    name: Schema.NullOr(Schema.String),
    base: Schema.String,
    worktree: Schema.Boolean,
  }),
]);
export type Where = typeof Where.Type;

const FolderErrors = [FolderNotFound, OutsideHome, FolderUnreadable] as const;

export const ProjectsApi = RpcGroup.make(
  Rpc.make('Projects', {
    payload: { '>': Schema.NullOr(Project.entity) },
    success: Schema.Array(Project.entity),
    stream: true,
  }),
  Rpc.make('ListFolder', {
    payload: { path: Schema.String, query: Schema.optionalKey(Schema.String) },
    success: FolderListing,
    error: Schema.Union(FolderErrors),
  }),
  Rpc.make('CreateFolder', {
    payload: { parent: Schema.String, name: Schema.String },
    success: FolderListing,
    error: Schema.Union([...FolderErrors, FolderExists, InvalidFolderName]),
  }),
  Rpc.make('OpenProject', {
    payload: { path: Schema.String },
    success: Project.entity,
    error: Schema.Union(FolderErrors),
  }),
  Rpc.make('Branches', {
    payload: { project: Schema.String },
    success: Branches,
    error: Schema.Union([ProjectNotFound, FolderNotFound]),
  }),
);
