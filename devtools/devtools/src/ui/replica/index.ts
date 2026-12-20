import { Effect, Layer, Option, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import type { ReplicaResult } from '@kestack/replica-toolkit';
import { stdEntity, stdRow } from '@kestack/replica-toolkit/std-toolkit';
import { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import {
  BranchesSchema,
  ReviewMark,
  markIdOf,
  ChangedFilesSchema,
  CommitsSchema,
  DiffSchema,
  FetchedSchema,
  FileContentsSchema,
  FolderListSchema,
  KnownFakeAppsSchema,
  MarkSchema,
  PackagesSchema,
  PullRequestFilterSchema,
  PullRequestsSchema,
  SourceSchema,
  UncommittedSchema,
  VerdictSchema,
  WorktreesSchema,
} from '../../server/rpc/contract/index.js';
import { DevtoolsServer } from '../services/devtools-server/contract/index.js';

export const KnownFakeApps = Replica.single('known-fake-apps', {
  schema: KnownFakeAppsSchema,
  persist: false,
  sync: () =>
    Sync.snapshot<typeof KnownFakeAppsSchema.Type, DevtoolsServer>({
      subscribe: () =>
        Stream.unwrap(
          Effect.map(DevtoolsServer, ({ fakeApps }) => fakeApps),
        ).pipe(Stream.map((known) => [known])),
    }),
});

const Open = Schema.Struct({ tabs: Schema.Array(KabukiSessionSummary) });

export const OpenTabs = Replica.single('open-tabs', {
  schema: Open,
  persist: false,
  sync: () =>
    Sync.snapshot<typeof Open.Type, DevtoolsServer>({
      subscribe: () =>
        Stream.unwrap(
          Effect.map(DevtoolsServer, ({ openTabs }) => openTabs),
        ).pipe(Stream.map((tabs) => [{ tabs }])),
    }),
});

export const Folders = Replica.single('folders', {
  args: Schema.Struct({ path: Schema.String }),
  schema: FolderListSchema,
  persist: false,
  fetch: ({ path }) =>
    Effect.flatMap(DevtoolsServer, (server) => server.listFolders(path)),
});

const Chosen = Schema.Struct({ folder: Schema.NullOr(Schema.String) });

export const Worktrees = Replica.single('worktrees', {
  args: Chosen,
  schema: WorktreesSchema,
  persist: false,
  fetch: ({ folder }) =>
    folder === null
      ? Effect.succeed({ worktrees: [] })
      : Effect.flatMap(DevtoolsServer, (server) =>
          server.listWorktrees(folder),
        ),
});

export const Packages = Replica.single('packages', {
  args: Chosen,
  schema: PackagesSchema,
  persist: false,
  fetch: ({ folder }) =>
    folder === null
      ? Effect.succeed({ packages: [] })
      : Effect.flatMap(DevtoolsServer, (server) => server.listPackages(folder)),
});

export const PullRequests = Replica.single('pull-requests', {
  args: Schema.Struct({
    filter: PullRequestFilterSchema,
    project: Schema.NullOr(Schema.String),
  }),
  schema: PullRequestsSchema,
  persist: false,
  staleTime: '1 minute',
  fetch: ({ filter, project }) =>
    Effect.flatMap(DevtoolsServer, (server) =>
      server.listPullRequests(filter, project),
    ),
});

const InProject = Schema.Struct({ project: Schema.String });

export const Fetched = Replica.single('fetched', {
  args: InProject,
  schema: FetchedSchema,
  persist: false,
  staleTime: '5 minutes',
  fetch: ({ project }) =>
    Effect.flatMap(DevtoolsServer, (server) => server.fetch(project)),
});

export const Uncommitted = Replica.single('uncommitted', {
  args: InProject,
  schema: UncommittedSchema,
  persist: false,
  staleTime: '10 seconds',
  fetch: ({ project }) =>
    Effect.flatMap(DevtoolsServer, (server) => server.listUncommitted(project)),
});

export const Branches = Replica.single('branches', {
  args: Schema.Struct({ project: Schema.String, remote: Schema.Boolean }),
  schema: BranchesSchema,
  persist: false,
  staleTime: '1 minute',
  fetch: ({ project, remote }) =>
    Effect.flatMap(DevtoolsServer, (server) =>
      server.listBranches(project, remote),
    ),
});

export const Commits = Replica.single('commits', {
  args: Schema.Struct({
    project: Schema.String,
    branch: Schema.NullOr(Schema.String),
  }),
  schema: CommitsSchema,
  persist: false,
  staleTime: '1 minute',
  fetch: ({ project, branch }) =>
    branch === null
      ? Effect.succeed({ commits: [] })
      : Effect.flatMap(DevtoolsServer, (server) =>
          server.listCommits(project, branch),
        ),
});

const InReview = Schema.Struct({
  project: Schema.String,
  source: Schema.NullOr(SourceSchema),
});

const EMPTY = {
  title: '',
  range: '',
  summary: '',
  url: null,
  files: [],
  context: [],
  commits: null,
  reviewer: null,
};

export const ChangedFiles = Replica.single('changed-files', {
  args: InReview,
  schema: ChangedFilesSchema,
  persist: false,
  staleTime: '30 seconds',
  fetch: ({ project, source }) =>
    source === null
      ? Effect.succeed(EMPTY)
      : Effect.flatMap(DevtoolsServer, (server) =>
          server.listChangedFiles(project, source),
        ),
});

export const Patch = Replica.single('patch', {
  args: Schema.Struct({
    project: Schema.String,
    source: Schema.NullOr(SourceSchema),
    path: Schema.NullOr(Schema.String),
  }),
  schema: DiffSchema,
  persist: false,
  staleTime: '30 seconds',
  fetch: ({ project, source, path }) =>
    source === null || path === null
      ? Effect.succeed({ patches: [] })
      : Effect.flatMap(DevtoolsServer, (server) =>
          server.readDiff(project, source, path),
        ),
});

export const Contents = Replica.single('file-contents', {
  args: Schema.Struct({
    project: Schema.String,
    source: Schema.NullOr(SourceSchema),
    path: Schema.String,
  }),
  schema: FileContentsSchema,
  persist: false,
  staleTime: '30 seconds',
  fetch: ({ project, source, path }) =>
    source === null
      ? Effect.succeed({ _tag: 'Text' as const, text: '' })
      : Effect.flatMap(DevtoolsServer, (server) =>
          server.readFile(project, source, path),
        ),
});

export const ReviewGroup = Replica.root().child('project').child('source');

export const ReviewMarks = Replica.collection('review-marks', {
  group: ReviewGroup,
  ...stdEntity(ReviewMark),
  sync: ({ project, source }) =>
    Sync.snapshot({
      fetch: () =>
        Effect.flatMap(DevtoolsServer, (server) =>
          Effect.map(server.listReviewed(project, source), (marks) =>
            marks.map(stdRow),
          ),
        ),
    }),
});

export const ReviewedFiles = Replica.query('ReviewedFiles', {
  requires: { marks: ReviewMarks },
  args: Schema.Struct({ project: Schema.String, source: Schema.String }),
  query:
    ({ project, source }, { marks }) =>
    (q) =>
      q.from({ mark: marks.at({ project, source }) }),
});

export const SetReviewed = Replica.mutation('SetReviewed', {
  requires: { marks: ReviewMarks, pullRequests: PullRequests },
  args: Schema.Struct({
    project: Schema.String,
    source: Schema.String,
    inserted: Schema.Array(MarkSchema),
    updated: Schema.Array(MarkSchema),
  }),
  optimistic: ({ project, source, inserted, updated }, { marks: rows }) => {
    const at = rows.at({ project, source });
    const markedAt = Date.now();
    for (const { path, hash, reviewed } of inserted)
      at.insert({
        markId: markIdOf(project, source, path),
        project,
        source,
        path,
        hash,
        reviewed,
        markedAt,
        _u: '',
        _d: false,
      });
    for (const { path, hash, reviewed } of updated)
      at.update(markIdOf(project, source, path), (row) => {
        row.hash = hash;
        row.reviewed = reviewed;
        row.markedAt = markedAt;
      });
  },
  run: ({ project, source, inserted, updated }) =>
    Effect.flatMap(DevtoolsServer, (server) =>
      server.setReviewed(project, source, [...inserted, ...updated]),
    ),
  commit: (written, { project, source }, { marks, pullRequests }) => {
    marks.at({ project, source }).upsert(written.map(stdRow));
    pullRequests.group({}).refresh();
  },
});

export const SubmitReview = Replica.mutation('SubmitReview', {
  requires: { pullRequests: PullRequests, files: ChangedFiles },
  args: Schema.Struct({
    project: Schema.String,
    number: Schema.Number,
    verdict: VerdictSchema,
    body: Schema.String,
  }),
  optimistic: () => {},
  run: ({ project, number, verdict, body }) =>
    Effect.flatMap(DevtoolsServer, (server) =>
      server.submitReview(project, number, verdict, body),
    ),
  commit: (_, { project, number }, { pullRequests, files }) => {
    pullRequests.group({}).refresh();
    files.at({ project, source: { _tag: 'PullRequest', number } }).refresh();
  },
});

export const ReviewFolders = Replica.collection('review-folders', {
  group: ReviewGroup,
  schema: Schema.Struct({ path: Schema.String, open: Schema.Boolean }),
  id: 'path',
});

export const OpenFolders = Replica.query('OpenFolders', {
  requires: { folders: ReviewFolders },
  args: Schema.Struct({ project: Schema.String, source: Schema.String }),
  query:
    ({ project, source }, { folders }) =>
    (q) =>
      q.from({ folder: folders.at({ project, source }) }),
});

export const Preferences = Replica.collection('preferences', {
  schema: Schema.Struct({ name: Schema.String, value: Schema.Unknown }),
  id: 'name',
});

export const ChosenPreferences = Replica.query('ChosenPreferences', {
  requires: { preferences: Preferences },
  args: Schema.Struct({}),
  query:
    (_, { preferences }) =>
    (q) =>
      q.from({ preference: preferences.at() }),
});

type Chosen = ReplicaResult<
  ReadonlyArray<{ readonly name: string; readonly value: unknown }>
>;

export const preference = <A, I>(
  name: string,
  schema: Schema.Codec<A, I>,
  fallback: NoInfer<A>,
) => {
  const decode = Schema.decodeUnknownOption(schema);
  const encode = Schema.encodeSync(schema);
  return {
    loaded: (chosen: Chosen) => chosen._tag !== 'Pending',
    of: (chosen: Chosen): A => {
      const rows = chosen._tag === 'Pending' ? null : chosen.value;
      const found = rows?.find((row) => row.name === name);
      return found === undefined
        ? fallback
        : Option.getOrElse(decode(found.value), () => fallback);
    },
    row: (value: A) => ({ name, value: encode(value) }),
  };
};

export const replicaLayer = Layer.mergeAll(
  KnownFakeApps.layer,
  OpenTabs.layer,
  Folders.layer,
  Worktrees.layer,
  Packages.layer,
  PullRequests.layer,
  Fetched.layer,
  Uncommitted.layer,
  Branches.layer,
  Commits.layer,
  ChangedFiles.layer,
  Patch.layer,
  Contents.layer,
  Preferences.layer,
  ReviewMarks.layer,
  ReviewFolders.layer,
);
