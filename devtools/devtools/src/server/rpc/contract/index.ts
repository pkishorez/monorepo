import { ChangesRpc } from './changes.js';
import { FakeAppsRpc } from './fake-apps.js';
import { ProjectsRpc } from './projects.js';
import { PullRequestsRpc } from './pull-requests.js';
import { ReviewsRpc } from './reviews.js';
import { ShotsRpc } from './shots.js';

export const RPC_PATH = '/rpc';

export const DevtoolsRpc = FakeAppsRpc.merge(
  ProjectsRpc,
  ShotsRpc,
  PullRequestsRpc,
  ChangesRpc,
  ReviewsRpc,
);

export {
  BranchSchema,
  BranchesSchema,
  ChangedFileSchema,
  ChangedFilesSchema,
  ReviewerSchema,
  ResolvedCommitsSchema,
  ChangesRefused,
  ChangesRpc,
  CommitSchema,
  CommitsSchema,
  DiffSchema,
  FileContentsSchema,
  FilePatchSchema,
  MAX_FILE_SIZE,
  FetchedSchema,
  SourceSchema,
  UncommittedSchema,
  UncommittedWorktreeSchema,
  sourceKeyOf,
} from './changes.js';
export {
  FakeAppRefused,
  FakeAppSchema,
  FakeAppsRpc,
  KnownFakeAppsSchema,
  KeptFakeAppSchema,
  StartEventSchema,
  WhereSchema,
} from './fake-apps.js';
export {
  FolderListSchema,
  FolderRefused,
  FolderSchema,
  PackageSchema,
  PackagesSchema,
  ProjectSchema,
  ProjectsRpc,
  WorktreeSchema,
  WorktreesSchema,
} from './projects.js';
export {
  ProjectPullRequestsSchema,
  PullRequestFilterSchema,
  PullRequestSchema,
  PullRequestsRpc,
  PullRequestsSchema,
  MyReviewSchema,
  ReviewRefused,
  VerdictSchema,
  isWanted,
} from './pull-requests.js';
export {
  MarkSchema,
  ReviewMark,
  markIdOf,
  ReviewMarksSchema,
  ReviewsFailed,
  ReviewsRpc,
  changesOf,
  progressOf,
} from './reviews.js';
export {
  NamedSceneSchema,
  ShotEventSchema,
  ShotSizeSchema,
  ShotsError,
  ShotsRpc,
  hiddenTabName,
  isHiddenTab,
  sizes,
} from './shots.js';

export type {
  Branch,
  Branches,
  ChangedFile,
  ChangedFiles,
  ResolvedCommits,
  Reviewer,
  Commit,
  Commits,
  Diff,
  FileContents,
  FilePatch,
  Fetched,
  Source,
  Uncommitted,
  UncommittedWorktree,
} from './changes.js';
export type {
  FakeApp,
  KnownFakeApps,
  KeptFakeApp,
  StartEvent,
  Where,
} from './fake-apps.js';
export type {
  Folder,
  FolderList,
  Package,
  Packages,
  Project,
  Worktree,
  Worktrees,
} from './projects.js';
export type {
  ProjectPullRequests,
  PullRequest,
  Asked,
  Checks,
  Decision,
  PullRequestFilter,
  PullRequests,
  MyReview,
  ReviewProgress,
  Verdict,
} from './pull-requests.js';
export type {
  FileReview,
  Mark,
  MarkChanges,
  Progress,
  ReviewMarks,
} from './reviews.js';
export type { NamedScene, Run, ShotEvent, ShotSize } from './shots.js';
