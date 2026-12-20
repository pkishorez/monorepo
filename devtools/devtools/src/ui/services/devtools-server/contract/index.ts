import { Context, Data } from 'effect';
import type { Effect, Layer, Stream } from 'effect';
import type {
  KabukiSession,
  KabukiSessionSummary,
} from '@kestack/devtools-kabuki/devtools';
import type {
  Branches,
  ChangedFiles,
  ChangesRefused,
  Commits,
  Diff,
  Fetched,
  FileContents,
  Mark,
  MyReview,
  PullRequestFilter,
  PullRequests,
  ReviewMarks,
  ReviewRefused,
  ReviewsFailed,
  Source,
  Verdict,
  Uncommitted,
  FakeApp,
  FakeAppRefused,
  FolderList,
  FolderRefused,
  KeptFakeApp,
  KnownFakeApps,
  Package,
  Packages,
  Project,
  StartEvent,
  Where,
  Worktree,
  Worktrees,
} from '../../../../server/rpc/contract/index.js';

export class ServerUnreachable extends Data.TaggedError('ServerUnreachable')<{
  readonly message: string;
}> {}

export class DevtoolsServer extends Context.Service<
  DevtoolsServer,
  DevtoolsServerShape
>()('App/service/DevtoolsServer') {}

export interface DevtoolsServerShape {
  readonly openTabs: Stream.Stream<
    ReadonlyArray<KabukiSessionSummary>,
    ServerUnreachable
  >;
  readonly session: (name: string) => Layer.Layer<KabukiSession>;
  readonly fakeApps: Stream.Stream<KnownFakeApps, ServerUnreachable>;
  readonly startFakeApp: (
    folder: string,
    how?: { readonly again: boolean },
  ) => Stream.Stream<StartEvent, FakeAppRefused | ServerUnreachable>;
  readonly addFakeApp: (
    folder: string,
  ) => Effect.Effect<KeptFakeApp, FakeAppRefused | ServerUnreachable>;
  readonly removeFakeApp: (
    id: string,
  ) => Effect.Effect<void, ServerUnreachable>;
  readonly listFolders: (
    path: string,
  ) => Effect.Effect<FolderList, FolderRefused | ServerUnreachable>;
  readonly addProject: (
    folder: string,
  ) => Effect.Effect<Project, FolderRefused | ServerUnreachable>;
  readonly removeProject: (
    id: string,
  ) => Effect.Effect<void, ServerUnreachable>;
  readonly listWorktrees: (
    folder: string,
  ) => Effect.Effect<Worktrees, FolderRefused | ServerUnreachable>;
  readonly listPackages: (
    folder: string,
  ) => Effect.Effect<Packages, FolderRefused | ServerUnreachable>;
  readonly listPullRequests: (
    filter: PullRequestFilter,
    project: string | null,
  ) => Effect.Effect<PullRequests, ServerUnreachable>;
  readonly fetch: (
    project: string,
  ) => Effect.Effect<Fetched, ChangesRefused | ServerUnreachable>;
  readonly listUncommitted: (
    project: string,
  ) => Effect.Effect<Uncommitted, ChangesRefused | ServerUnreachable>;
  readonly listBranches: (
    project: string,
    remote: boolean,
  ) => Effect.Effect<Branches, ChangesRefused | ServerUnreachable>;
  readonly listCommits: (
    project: string,
    branch: string,
  ) => Effect.Effect<Commits, ChangesRefused | ServerUnreachable>;
  readonly listChangedFiles: (
    project: string,
    source: Source,
  ) => Effect.Effect<ChangedFiles, ChangesRefused | ServerUnreachable>;
  readonly readDiff: (
    project: string,
    source: Source,
    path: string,
  ) => Effect.Effect<Diff, ChangesRefused | ServerUnreachable>;
  readonly readFile: (
    project: string,
    source: Source,
    path: string,
  ) => Effect.Effect<FileContents, ChangesRefused | ServerUnreachable>;
  readonly listReviewed: (
    project: string,
    source: string,
  ) => Effect.Effect<ReviewMarks, ReviewsFailed | ServerUnreachable>;
  readonly setReviewed: (
    project: string,
    source: string,
    marks: ReadonlyArray<Mark>,
  ) => Effect.Effect<ReviewMarks, ReviewsFailed | ServerUnreachable>;
  readonly submitReview: (
    project: string,
    number: number,
    verdict: Verdict,
    body: string,
  ) => Effect.Effect<MyReview, ReviewRefused | ServerUnreachable>;
}

export type {
  FakeApp,
  FolderList,
  KeptFakeApp,
  KnownFakeApps,
  Package,
  Project,
  StartEvent,
  Where,
  Worktree,
};
