import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import {
  FakeAppRefused,
  FakeAppSchema,
  FolderRefused,
  KeptFakeAppSchema,
  ProjectSchema,
  type FakeApp,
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
import { shopSession } from './session.js';

const State = Schema.Struct({
  answering: Schema.Boolean,
  builds: Schema.Literals(['finish', 'held', 'fail']),
  running: Schema.Array(FakeAppSchema),
  kept: Schema.Array(KeptFakeAppSchema),
  projects: Schema.Array(ProjectSchema),
  tabs: Schema.Array(KabukiSessionSummary),
});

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
    }),
});
