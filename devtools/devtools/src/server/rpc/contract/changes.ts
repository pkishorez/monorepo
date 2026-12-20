import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { MyReviewSchema } from './pull-requests.js';

export const SourceSchema = Schema.Union([
  Schema.TaggedStruct('PullRequest', { number: Schema.Number }),
  Schema.TaggedStruct('Uncommitted', { worktree: Schema.String }),
  Schema.TaggedStruct('Compare', { base: Schema.String, head: Schema.String }),
]).annotate({
  title: 'Source',
  description:
    'What a review reads: a pull request by its number, the uncommitted changes of a worktree by its folder, or the changes on head since it left base, each a branch or a commit.',
});
export type Source = typeof SourceSchema.Type;

export const sourceKeyOf = (source: Source) =>
  source._tag === 'PullRequest'
    ? `pull/${source.number}`
    : source._tag === 'Uncommitted'
      ? `uncommitted/${source.worktree}`
      : `compare/${source.base}...${source.head}`;

export const FetchedSchema = Schema.Struct({
  fetchedAt: Schema.NullOr(Schema.Number),
}).annotate({
  title: 'Fetched',
  description: 'When the project last fetched from its origin, if ever.',
});
export type Fetched = typeof FetchedSchema.Type;

export const UncommittedWorktreeSchema = Schema.Struct({
  name: Schema.String,
  folder: Schema.String,
  path: Schema.String,
  branch: Schema.NullOr(Schema.String),
  main: Schema.Boolean,
  files: Schema.Number,
  folders: Schema.Number,
  added: Schema.Number,
  removed: Schema.Number,
}).annotate({
  title: 'Uncommitted worktree',
  description:
    'A worktree git knows, with how many files and folders hold changes not yet committed, and the lines they add and remove.',
});
export type UncommittedWorktree = typeof UncommittedWorktreeSchema.Type;

export const UncommittedSchema = Schema.Struct({
  worktrees: Schema.Array(UncommittedWorktreeSchema),
});
export type Uncommitted = typeof UncommittedSchema.Type;

export const BranchSchema = Schema.Struct({
  name: Schema.String,
  remote: Schema.Boolean,
  upstream: Schema.NullOr(Schema.String),
  parent: Schema.NullOr(Schema.String),
  against: Schema.NullOr(Schema.String),
  ahead: Schema.Number,
  behind: Schema.Number,
  worktree: Schema.NullOr(
    Schema.Struct({ name: Schema.String, main: Schema.Boolean }),
  ),
  main: Schema.Boolean,
  merged: Schema.Boolean,
  committedAt: Schema.Number,
}).annotate({
  title: 'Branch',
  description:
    'A branch, local or on the remote: the branch whose tip is its nearest ancestor, how far ahead and behind it is of that parent or else of its upstream, the worktree it is checked out in, and whether the default branch holds it.',
});
export type Branch = typeof BranchSchema.Type;

export const BranchesSchema = Schema.Struct({
  base: Schema.String,
  branches: Schema.Array(BranchSchema),
});
export type Branches = typeof BranchesSchema.Type;

export const CommitSchema = Schema.Struct({
  sha: Schema.String,
  subject: Schema.String,
  author: Schema.String,
  committedAt: Schema.Number,
});
export type Commit = typeof CommitSchema.Type;

export const CommitsSchema = Schema.Struct({
  commits: Schema.Array(CommitSchema),
});
export type Commits = typeof CommitsSchema.Type;

export const ChangedFileSchema = Schema.Struct({
  path: Schema.String,
  status: Schema.Literals(['added', 'modified', 'deleted']),
  added: Schema.Number,
  removed: Schema.Number,
  hash: Schema.String,
}).annotate({
  title: 'Changed file',
  description:
    'A file a review shows: what happened to it, the lines it adds and removes, and the hash of its contents now.',
});
export type ChangedFile = typeof ChangedFileSchema.Type;

export const ResolvedCommitsSchema = Schema.Struct({
  base: Schema.String,
  head: Schema.String,
}).annotate({
  title: 'Resolved commits',
  description:
    'The commit a review starts from and the one it ends at, so its diffs and files are read there without asking GitHub again.',
});
export type ResolvedCommits = typeof ResolvedCommitsSchema.Type;

export const ReviewerSchema = Schema.Struct({
  account: Schema.String,
  mine: Schema.Boolean,
  myReview: Schema.NullOr(MyReviewSchema),
}).annotate({
  title: 'Reviewer',
  description:
    'Who reviews a pull request here: the GitHub account DevTools reads it as, whether that account opened it, and its last review of it.',
});
export type Reviewer = typeof ReviewerSchema.Type;

export const ChangedFilesSchema = Schema.Struct({
  title: Schema.String,
  range: Schema.String,
  summary: Schema.String,
  url: Schema.NullOr(Schema.String),
  files: Schema.Array(ChangedFileSchema),
  context: Schema.Array(Schema.String),
  commits: Schema.NullOr(ResolvedCommitsSchema),
  reviewer: Schema.NullOr(ReviewerSchema),
}).annotate({
  title: 'Changed files',
  description:
    'The files a source changes, with a line that sums them up, and the path of every other file at its head, to show the whole repository around them; for a pull request, who reviews it here.',
});
export type ChangedFiles = typeof ChangedFilesSchema.Type;

export const FilePatchSchema = Schema.Struct({
  path: Schema.String,
  patch: Schema.String,
});
export type FilePatch = typeof FilePatchSchema.Type;

export const DiffSchema = Schema.Struct({
  patches: Schema.Array(FilePatchSchema),
}).annotate({
  title: 'Diff',
  description:
    'What changed in a file, or in every changed file under a folder: one patch per file, in path order.',
});
export type Diff = typeof DiffSchema.Type;

export const MAX_FILE_SIZE = 1024 * 1024;

export const FileContentsSchema = Schema.Union([
  Schema.TaggedStruct('Text', { text: Schema.String }),
  Schema.TaggedStruct('Binary', { size: Schema.Number }),
  Schema.TaggedStruct('TooBig', { size: Schema.Number }),
]).annotate({
  title: 'File contents',
  description:
    'A file as it is at the head of a source: its text, or, for a binary file or one over a megabyte, only its size in bytes.',
});
export type FileContents = typeof FileContentsSchema.Type;

export class ChangesRefused extends Schema.TaggedError<ChangesRefused>(
  'ChangesRefused',
)('ChangesRefused', { message: Schema.String }) {}

const Project = { project: Schema.String };

export const ChangesRpc = RpcGroup.make(
  Rpc.make('Fetch', {
    payload: Project,
    success: FetchedSchema,
    error: ChangesRefused,
  }),
  Rpc.make('ListUncommitted', {
    payload: Project,
    success: UncommittedSchema,
    error: ChangesRefused,
  }),
  Rpc.make('ListBranches', {
    payload: { ...Project, remote: Schema.Boolean },
    success: BranchesSchema,
    error: ChangesRefused,
  }),
  Rpc.make('ListCommits', {
    payload: { ...Project, branch: Schema.String },
    success: CommitsSchema,
    error: ChangesRefused,
  }),
  Rpc.make('ListChangedFiles', {
    payload: { ...Project, source: SourceSchema },
    success: ChangedFilesSchema,
    error: ChangesRefused,
  }),
  Rpc.make('ReadDiff', {
    payload: { ...Project, source: SourceSchema, path: Schema.String },
    success: DiffSchema,
    error: ChangesRefused,
  }),
  Rpc.make('ReadFile', {
    payload: { ...Project, source: SourceSchema, path: Schema.String },
    success: FileContentsSchema,
    error: ChangesRefused,
  }),
);
