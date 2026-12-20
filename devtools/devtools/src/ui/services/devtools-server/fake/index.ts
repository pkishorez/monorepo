import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import {
  ChangesRefused,
  FakeAppRefused,
  FakeAppSchema,
  FolderRefused,
  KeptFakeAppSchema,
  ProjectSchema,
  ReviewMarksSchema,
  ReviewRefused,
  VerdictSchema,
  changesOf,
  progressOf,
  sourceKeyOf,
  type FakeApp,
  type Source,
} from '../../../../server/rpc/contract/index.js';
import { DevtoolsServer, ServerUnreachable } from '../contract/index.js';
import {
  expanded,
  foldersAt,
  packagesIn,
  repositoryAt,
  shortened,
  whereOf,
  worktreesOf,
} from './disk.js';
import {
  contentsOf,
  ACCOUNT,
  branchesOf,
  changedFilesOf,
  commitsOf,
  marked,
  patchesUnder,
  pullRequestKey,
  uncommittedOf,
  wantedOf,
} from './review.js';
import { shopSession } from './session.js';

const State = Schema.Struct({
  answering: Schema.Boolean,
  builds: Schema.Literals(['finish', 'held', 'fail']),
  running: Schema.Array(FakeAppSchema),
  kept: Schema.Array(KeptFakeAppSchema),
  projects: Schema.Array(ProjectSchema),
  tabs: Schema.Array(KabukiSessionSummary),
  changes: Schema.Literals(['answer', 'held', 'fail']),
  diffs: Schema.Literals(['answer', 'held']),
  signedIn: Schema.Boolean,
  online: Schema.Boolean,
  clean: Schema.Boolean,
  big: Schema.Boolean,
  changed: Schema.Array(Schema.String),
  marks: ReviewMarksSchema,
  reviews: Schema.Literals(['answer', 'held', 'fail']),
  sent: Schema.Array(
    Schema.Struct({
      number: Schema.Number,
      verdict: VerdictSchema,
      at: Schema.Number,
    }),
  ),
});

type Now = typeof State.Type;

type Kept = typeof State.Type.kept;
type Projects = typeof State.Type.projects;

const Placed = Schema.Struct({ folder: Schema.String });

const lastOf = (folder: string) =>
  folder.split('/').findLast((part) => part !== '') ?? 'app';

const keeping = (kept: Kept, folder: string): Kept =>
  kept.some((one) => one.folder === folder)
    ? kept
    : [
        {
          id:
            kept.filter((one) => lastOf(one.folder) === lastOf(folder))
              .length === 0
              ? lastOf(folder)
              : `${lastOf(folder)}-${kept.length + 1}`,
          folder,
          name: `@kestack/${lastOf(folder)}`,
          where: whereOf(folder),
        },
        ...kept,
      ];

const projectAt = (projects: Projects, folder: string): Projects => {
  const repository = repositoryAt(folder);
  return repository === null || projects.some((one) => one.folder === folder)
    ? projects
    : [
        {
          id: repository.name,
          folder,
          path: shortened(folder),
          name: repository.name,
          found: true,
          worktrees: repository.worktrees,
        },
        ...projects,
      ];
};

const refused = (message: string) =>
  Effect.fail(new FolderRefused({ message }));

const appIn = (kept: Kept, folder: string, builtAt: number): FakeApp => {
  const { id, name } = kept.find((one) => one.folder === folder)!;
  return { id, name, folder, url: `/fakes/${id}/`, builtAt };
};

const served = (running: ReadonlyArray<FakeApp>, app: FakeApp) =>
  running.some((one) => one.id === app.id)
    ? running.map((one) => (one.id === app.id ? app : one))
    : [...running, app];

const tabOf = (
  name: string,
  app: string,
  url = 'http://localhost:5173/',
): KabukiSessionSummary => ({
  name,
  app,
  environment: new URL(url).host,
  url,
  origin: null,
  connectedAt: Date.now(),
  leftAt: null,
});

const gone = () =>
  new ServerUnreachable({ message: 'DevTools isn’t running.' });

const changesAre = (how: Now['changes'], description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, changes: how })),
  );

const online = (online: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, online })),
  );

const diffsAre = (how: Now['diffs'], description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, diffs: how })),
  );

const diffsSettled = (state: SubscriptionRef.SubscriptionRef<Now>) =>
  SubscriptionRef.changes(state).pipe(
    Stream.filter((now) => now.diffs !== 'held'),
    Stream.runHead,
    Effect.flatMap(Effect.fromOption),
    Effect.orDie,
  );

const settled = (state: SubscriptionRef.SubscriptionRef<Now>) =>
  SubscriptionRef.changes(state).pipe(
    Stream.filter((now) => now.changes !== 'held'),
    Stream.runHead,
    Effect.flatMap(Effect.fromOption),
    Effect.orDie,
  );

const answered = <A>(
  state: SubscriptionRef.SubscriptionRef<Now>,
  answer: (now: Now) => A,
) =>
  Effect.flatMap(settled(state), (now) =>
    now.changes === 'fail'
      ? Effect.fail(
          new ChangesRefused({
            message: 'git could not read the repository: index.lock exists.',
          }),
        )
      : Effect.succeed(answer(now)),
  );

const progressIn = (now: Now, project: string, number: number) => {
  const source: Source = { _tag: 'PullRequest', number };
  const marks = now.marks
    .map(({ value }) => value)
    .filter(
      (mark) => mark.project === project && mark.source === sourceKeyOf(source),
    );
  if (marks.length === 0) return null;
  const { total, reviewed, changed } = progressOf(
    changedFilesOf(source, now.changed, now.big).files,
    marks,
  );
  return { total, reviewed, changed };
};

const reviewsAre = (how: Now['reviews'], description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, reviews: how })),
  );

const builds = (how: typeof State.Type.builds) =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, builds: how })),
  );

export const devtoolsServer = Fake.make({
  name: 'devtoolsServer',
  state: State,
  initial: {
    answering: true,
    builds: 'finish',
    running: [],
    kept: [],
    projects: [],
    tabs: [],
    changes: 'answer',
    diffs: 'answer',
    signedIn: true,
    online: true,
    clean: false,
    big: false,
    changed: [],
    marks: [],
    reviews: 'answer',
    sent: [],
  },
  controls: {
    HoldBuilds: builds('held'),
    FinishBuilds: builds('finish'),
    FailBuilds: builds('fail'),
    KeepApp: Fake.control(
      State,
      Placed.annotate({
        description: 'An app DevTools keeps, with no build of it served',
      }),
      ({ folder }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          kept: keeping(now.kept, folder),
        })),
    ),
    ServeApp: Fake.control(
      State,
      Placed.annotate({
        description: 'An app DevTools keeps and serves a build of',
      }),
      ({ folder }, state) =>
        SubscriptionRef.update(state, (now) => {
          const kept = keeping(now.kept, folder);
          return {
            ...now,
            kept,
            running: served(now.running, appIn(kept, folder, Date.now())),
          };
        }),
    ),
    LoseFolder: Fake.control(
      State,
      Schema.Struct({ folder: Schema.String }).annotate({
        description: 'The folder of a kept app is deleted',
      }),
      ({ folder }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          kept: now.kept.map((one) =>
            one.folder === folder
              ? {
                  ...one,
                  where: {
                    found: false,
                    repository: null,
                    repo: null,
                    worktree: null,
                    branch: null,
                    path: shortened(folder),
                  },
                }
              : one,
          ),
        })),
    ),
    KeepProject: Fake.control(
      State,
      Schema.Struct({ folder: Schema.String }).annotate({
        description: 'A git repository DevTools keeps as a Project',
      }),
      ({ folder }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          projects: projectAt(now.projects, folder),
        })),
    ),
    LoseProjectFolder: Fake.control(
      State,
      Schema.Struct({ folder: Schema.String }).annotate({
        description: 'The folder of a Project is deleted',
      }),
      ({ folder }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          projects: now.projects.map((one) =>
            one.folder === folder ? { ...one, found: false } : one,
          ),
        })),
    ),
    RemoveElsewhere: Fake.control(
      State,
      Schema.Struct({ folder: Schema.String }).annotate({
        description: 'A kept app is Removed from another tab',
      }),
      ({ folder }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          kept: now.kept.filter((one) => one.folder !== folder),
          running: now.running.filter((one) => one.folder !== folder),
        })),
    ),
    OpenTab: Fake.control(
      State,
      Schema.Struct({
        name: Schema.String,
        app: Schema.String,
        url: Schema.optionalKey(Schema.String),
      }),
      ({ name, app, url }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          tabs: [...now.tabs, tabOf(name, app, url)],
        })),
    ),
    LoseTab: Fake.control(
      State,
      Schema.Struct({ name: Schema.String }),
      ({ name }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          tabs: now.tabs.map((tab) =>
            tab.name === name ? { ...tab, leftAt: Date.now() } : tab,
          ),
        })),
    ),
    CloseTab: Fake.control(
      State,
      Schema.Struct({ name: Schema.String }),
      ({ name }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          tabs: now.tabs.filter((tab) => tab.name !== name),
        })),
    ),
    HoldChanges: changesAre(
      'held',
      'Holds back what git and GitHub answer, until let go',
    ),
    AnswerChanges: changesAre('answer', 'git and GitHub answer'),
    FailChanges: changesAre('fail', 'git fails to read the repository'),
    HoldDiffs: diffsAre(
      'held',
      'Holds back every diff git reads, until let go',
    ),
    AnswerDiffs: diffsAre('answer', 'git answers every diff'),
    GoOffline: online(false, 'git cannot reach origin to fetch'),
    GoOnline: online(true, 'git reaches origin again'),
    SignOutOfGitHub: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'No GitHub account in gh can read the repository',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, signedIn: false })),
    ),
    GrowReview: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description:
          'Every review also changes 300 generated files in one folder',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, big: true })),
    ),
    CleanWorktrees: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'Every worktree has its changes committed',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, clean: true })),
    ),
    ChangeFile: Fake.control(
      State,
      Schema.Struct({ path: Schema.String }).annotate({
        description: 'A new commit changes a file of every review',
      }),
      ({ path }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          changed: [...now.changed, path],
        })),
    ),
    MarkReviewed: Fake.control(
      State,
      Schema.Struct({
        number: Schema.Number,
        paths: Schema.Array(Schema.String),
      }).annotate({
        description: 'Files of a pull request were marked reviewed before',
      }),
      ({ number, paths }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          marks: marked(
            now.marks,
            'kestack',
            pullRequestKey(number),
            Object.values(
              changesOf(
                changedFilesOf({ _tag: 'PullRequest', number }, now.changed)
                  .files,
                [],
                paths,
                true,
              ),
            ).flat(),
            0,
          ),
        })),
    ),
    ReviewWhole: Fake.control(
      State,
      Schema.Struct({ number: Schema.Number }).annotate({
        description: 'Every file of a pull request was marked reviewed',
      }),
      ({ number }, state) =>
        SubscriptionRef.update(state, (now) => {
          const { files } = changedFilesOf(
            { _tag: 'PullRequest', number },
            now.changed,
          );
          return {
            ...now,
            marks: marked(
              now.marks,
              'kestack',
              pullRequestKey(number),
              files.map(({ path, hash }) => ({ path, hash, reviewed: true })),
              0,
            ),
          };
        }),
    ),
    HoldReviews: reviewsAre(
      'held',
      'Holds back what GitHub answers to a review, until let go',
    ),
    AnswerReviews: reviewsAre('answer', 'GitHub takes every review'),
    RefuseReviews: reviewsAre('fail', 'GitHub refuses every review'),
    SendReview: Fake.control(
      State,
      Schema.Struct({ number: Schema.Number, verdict: VerdictSchema }).annotate(
        { description: 'I sent a review of a pull request on GitHub before' },
      ),
      ({ number, verdict }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          sent: [
            ...now.sent,
            { number, verdict, at: Date.now() - 3 * 60 * 60 * 1000 },
          ],
        })),
    ),
    StopAnswering: Fake.control(State, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, answering: false })),
    ),
  },
  layer: (state) =>
    Layer.succeed(DevtoolsServer)({
      fakeApps: SubscriptionRef.changes(state).pipe(
        Stream.mapEffect((now) =>
          now.answering ? Effect.succeed(now) : Effect.fail(gone()),
        ),
        Stream.changesWith(
          (one, next) =>
            one.running === next.running &&
            one.kept === next.kept &&
            one.projects === next.projects,
        ),
        Stream.map(({ running, kept, projects }) => ({
          running,
          kept,
          projects,
        })),
      ),
      openTabs: SubscriptionRef.changes(state).pipe(
        Stream.mapEffect((now) =>
          now.answering ? Effect.succeed(now.tabs) : Effect.fail(gone()),
        ),
        Stream.changes,
      ),
      session: () => shopSession,
      startFakeApp: (folder) =>
        Stream.concat(
          Stream.succeed({
            _tag: 'Output' as const,
            line: 'transforming 1,204 modules…',
          }),
          Stream.fromEffect(
            Effect.gen(function* () {
              const settled = yield* SubscriptionRef.changes(state).pipe(
                Stream.filter((now) => now.builds !== 'held'),
                Stream.runHead,
                Effect.flatMap(Effect.fromOption),
                Effect.orDie,
              );
              const kept = keeping(settled.kept, folder);
              yield* SubscriptionRef.update(state, (now) => ({ ...now, kept }));
              if (settled.builds === 'fail')
                return yield* new FakeAppRefused({
                  message:
                    'The build failed.\nsrc/app.tsx: Could not resolve "./missing"',
                });
              const app = appIn(kept, folder, Date.now());
              yield* SubscriptionRef.update(state, (now) => ({
                ...now,
                running: served(now.running, app),
              }));
              return { _tag: 'Started' as const, app, built: true };
            }),
          ),
        ),
      addFakeApp: (folder) =>
        folder.startsWith('/')
          ? SubscriptionRef.modify(state, (now) => {
              const kept = keeping(now.kept, folder);
              return [
                kept.find((one) => one.folder === folder)!,
                { ...now, kept },
              ];
            })
          : Effect.fail(
              new FakeAppRefused({
                message: 'The folder must be an absolute path.',
              }),
            ),
      removeFakeApp: (id) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          kept: now.kept.filter((one) => one.id !== id),
          running: now.running.filter((one) => one.id !== id),
        })),
      listFolders: (path) => {
        const list = foldersAt(path);
        return list === null
          ? refused(`${path} is not a full path.`)
          : Effect.succeed(list);
      },
      addProject: (path) => {
        const folder = expanded(path);
        return repositoryAt(folder) === null
          ? refused(`${path} is not the top folder of a git repository.`)
          : SubscriptionRef.modify(state, (now) => {
              const projects = projectAt(now.projects, folder);
              return [
                projects.find((one) => one.folder === folder)!,
                { ...now, projects },
              ];
            });
      },
      removeProject: (id) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          projects: now.projects.filter((one) => one.id !== id),
        })),
      listWorktrees: (folder) => {
        const worktrees = worktreesOf(folder);
        return worktrees === null
          ? refused(`${folder} is not the top folder of a git repository.`)
          : Effect.succeed({ worktrees });
      },
      listPackages: (folder) => {
        const packages = packagesIn(folder);
        return packages === null
          ? refused(`${folder} is not there.`)
          : Effect.succeed({ packages });
      },
      listPullRequests: (filter, project) =>
        Effect.map(settled(state), (now) => ({
          projects: now.projects
            .filter(
              (one) => one.found && (project === null || one.id === project),
            )
            .map((one) =>
              now.signedIn
                ? {
                    project: one.id,
                    name: one.name,
                    account: ACCOUNT,
                    message: null,
                    pullRequests: wantedOf(filter, now.sent).map(
                      (pullRequest) => ({
                        ...pullRequest,
                        progress: progressIn(now, one.id, pullRequest.number),
                      }),
                    ),
                  }
                : {
                    project: one.id,
                    name: one.name,
                    account: null,
                    message: `No GitHub account signed in to gh can read kestack/${one.name}. Sign in with: gh auth login`,
                    pullRequests: [],
                  },
            ),
        })),
      fetch: () =>
        Effect.flatMap(
          answered(state, (now) => now.online),
          (online) =>
            online
              ? Effect.succeed({ fetchedAt: Date.now() - 2 * 60 * 1000 })
              : Effect.fail(
                  new ChangesRefused({
                    message:
                      'ssh: Could not resolve hostname github.com: nodename nor servname provided, or not known',
                  }),
                ),
        ),
      listUncommitted: () =>
        answered(state, (now) => ({ worktrees: uncommittedOf(now.clean) })),
      listBranches: (_, remote) => answered(state, () => branchesOf(remote)),
      listCommits: (_, branch) => answered(state, () => commitsOf(branch)),
      listChangedFiles: (_, source) =>
        answered(state, (now) =>
          changedFilesOf(source, now.changed, now.big, now.sent),
        ),
      readDiff: (_, __, path) =>
        Effect.flatMap(
          Effect.andThen(diffsSettled(state), () =>
            answered(state, (now) => patchesUnder(path, now.big)),
          ),
          (patches) =>
            patches.length > 0
              ? Effect.succeed({ patches })
              : Effect.fail(
                  new ChangesRefused({ message: `${path} has no changes.` }),
                ),
        ),
      readFile: (_, __, path) =>
        Effect.andThen(diffsSettled(state), () =>
          answered(state, () => contentsOf(path)),
        ),
      listReviewed: (project, source) =>
        Effect.map(SubscriptionRef.get(state), (now) =>
          now.marks.filter(
            ({ value }) => value.project === project && value.source === source,
          ),
        ),
      submitReview: (_, number, verdict) =>
        SubscriptionRef.changes(state).pipe(
          Stream.filter((now) => now.reviews !== 'held'),
          Stream.runHead,
          Effect.flatMap(Effect.fromOption),
          Effect.orDie,
          Effect.flatMap((now) =>
            now.reviews === 'fail'
              ? Effect.fail(
                  new ReviewRefused({
                    message:
                      'GraphQL: Could not resolve to a PullRequest with the number of 214. (repository.pullRequest)',
                  }),
                )
              : SubscriptionRef.modify(state, (latest) => {
                  const review = { verdict, at: Date.now() };
                  return [
                    review,
                    {
                      ...latest,
                      sent: [...latest.sent, { number, ...review }],
                    },
                  ];
                }),
          ),
        ),
      setReviewed: (project, source, marks) =>
        SubscriptionRef.modify(state, (now) => {
          const next = marked(now.marks, project, source, marks, Date.now());
          const paths = new Set(marks.map(({ path }) => path));
          return [
            next.filter(
              ({ value }) =>
                value.project === project &&
                value.source === source &&
                paths.has(value.path),
            ),
            { ...now, marks: next },
          ];
        }),
    }),
});
