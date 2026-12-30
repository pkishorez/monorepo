import { Effect, Layer, Schema } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import type { ReplicaResult } from '@kestack/replica-toolkit';
import {
  App,
  Browser,
  FolderList,
  Instance,
  BrowserAsked,
  InstanceAt,
  Log,
  PlayAsked,
  Project,
  Scenario,
  ScenarioRun,
  StartAsked,
  StopAsked,
  WorktreeAt,
} from '../../../server/workbench/rpc/workbench/contract/index.js';
import { WorkbenchServer } from '../services/workbench-server/contract/index.js';

const Projects = Replica.collection('workbench-projects', {
  schema: Project,
  id: 'id',
  sync: () =>
    Sync.snapshot<Project, WorkbenchServer>({
      fetch: () => Effect.flatMap(WorkbenchServer, (server) => server.projects),
      pollEvery: '2 seconds',
    }),
});

const Instances = Replica.collection('workbench-instances', {
  schema: Instance,
  id: 'id',
  sync: () =>
    Sync.snapshot<Instance, WorkbenchServer>({
      fetch: () =>
        Effect.flatMap(WorkbenchServer, (server) => server.instances),
      pollEvery: '1 second',
    }),
});

const Browsers = Replica.collection('workbench-browsers', {
  schema: Browser,
  id: 'id',
  sync: () =>
    Sync.snapshot<Browser, WorkbenchServer>({
      fetch: () => Effect.flatMap(WorkbenchServer, (server) => server.browsers),
      pollEvery: '1 second',
    }),
});

const ScenarioRuns = Replica.collection('workbench-scenario-runs', {
  schema: ScenarioRun,
  id: 'id',
  sync: () =>
    Sync.snapshot<ScenarioRun, WorkbenchServer>({
      fetch: () =>
        Effect.flatMap(WorkbenchServer, (server) => server.scenarioRuns),
      pollEvery: '1 second',
    }),
});

export const WorkbenchScenarios = Replica.single('workbench-scenarios', {
  args: WorktreeAt,
  schema: Schema.Struct({ scenarios: Schema.Array(Scenario) }),
  refetchOnFocus: true,
  fetch: (at) =>
    Effect.flatMap(WorkbenchServer, (server) =>
      Effect.map(server.scenarios(at), (scenarios) => ({ scenarios })),
    ),
});

export const WorkbenchApps = Replica.single('workbench-apps', {
  args: Schema.Struct({ project: Schema.String, worktree: Schema.String }),
  schema: Schema.Struct({ apps: Schema.Array(App) }),
  refetchOnFocus: true,
  fetch: (asked) =>
    Effect.flatMap(WorkbenchServer, (server) =>
      Effect.map(server.apps(asked), (apps) => ({ apps })),
    ),
});

export const WorkbenchLog = Replica.single('workbench-log', {
  args: InstanceAt,
  schema: Log,
  persist: false,
  pollEvery: '1 second',
  fetch: (asked) =>
    Effect.flatMap(WorkbenchServer, (server) => server.log(asked)),
});

export const Folders = Replica.single('workbench-folders', {
  args: Schema.Struct({ path: Schema.NullOr(Schema.String) }),
  schema: FolderList,
  persist: false,
  fetch: ({ path }) =>
    Effect.flatMap(WorkbenchServer, (server) => server.folders(path)),
});

export const WorkbenchProjects = Replica.query('WorkbenchProjects', {
  requires: { projects: Projects },
  args: Schema.Struct({}),
  query:
    (_, { projects }) =>
    (q) =>
      q
        .from({ project: projects.at({}) })
        .orderBy(({ project }) => project.id, 'asc'),
});

export const WorkbenchInstances = Replica.query('WorkbenchInstances', {
  requires: { instances: Instances },
  args: Schema.Struct({}),
  query:
    (_, { instances }) =>
    (q) =>
      q
        .from({ instance: instances.at({}) })
        .orderBy(({ instance }) => instance.id, 'asc'),
});

export const WorkbenchBrowsers = Replica.query('WorkbenchBrowsers', {
  requires: { browsers: Browsers },
  args: Schema.Struct({}),
  query:
    (_, { browsers }) =>
    (q) =>
      q
        .from({ browser: browsers.at({}) })
        .orderBy(({ browser }) => browser.id, 'asc'),
});

export const WorkbenchScenarioRuns = Replica.query('WorkbenchScenarioRuns', {
  requires: { runs: ScenarioRuns },
  args: Schema.Struct({}),
  query:
    (_, { runs }) =>
    (q) =>
      q.from({ run: runs.at({}) }).orderBy(({ run }) => run.id, 'asc'),
});

export const PlayScenarios = Replica.mutation('PlayScenarios', {
  requires: { runs: ScenarioRuns },
  args: PlayAsked,
  optimistic: () => undefined,
  run: (asked) =>
    Effect.flatMap(WorkbenchServer, (server) => server.playScenarios(asked)),
  commit: (waiting, _, { runs }) => {
    runs.at({}).upsert(waiting);
    runs.at({}).refresh();
  },
});

export const StopScenarios = Replica.mutation('StopScenarios', {
  requires: { runs: ScenarioRuns, instances: Instances },
  args: Schema.Struct({}),
  optimistic: () => undefined,
  run: () => Effect.flatMap(WorkbenchServer, (server) => server.stopScenarios),
  commit: (stopped, _, { runs, instances }) => {
    runs.at({}).upsert(stopped);
    runs.at({}).refresh();
    instances.at({}).refresh();
  },
});

export const OpenBrowser = Replica.mutation('OpenBrowser', {
  requires: { browsers: Browsers },
  args: BrowserAsked,
  optimistic: () => undefined,
  run: (asked) =>
    Effect.flatMap(WorkbenchServer, (server) => server.openBrowser(asked)),
  commit: (opened, _, { browsers }) => {
    browsers.at({}).upsert([opened]);
    browsers.at({}).refresh();
  },
});

export const CloseBrowser = Replica.mutation('CloseBrowser', {
  requires: { browsers: Browsers },
  args: Schema.Struct({ id: Schema.String }),
  optimistic: ({ id }, { browsers }) => {
    browsers.at({}).update(id, (draft) => {
      draft.status = 'Closing';
    });
  },
  run: ({ id }) =>
    Effect.flatMap(WorkbenchServer, (server) => server.closeBrowser(id)),
  commit: (closed, _, { browsers }) => {
    browsers.at({}).remove([closed]);
  },
});

export const AddProject = Replica.mutation('AddProject', {
  requires: { projects: Projects },
  args: Schema.Struct({ folder: Schema.String }),
  optimistic: () => undefined,
  run: ({ folder }) =>
    Effect.flatMap(WorkbenchServer, (server) => server.addProject(folder)),
  commit: (added, _, { projects }) => {
    projects.at({}).upsert([added]);
  },
});

export const RemoveProject = Replica.mutation('RemoveProject', {
  requires: { projects: Projects, instances: Instances },
  args: Schema.Struct({ id: Schema.String }),
  optimistic: ({ id }, { projects }) => {
    projects.at({}).delete(id);
  },
  run: ({ id }) =>
    Effect.flatMap(WorkbenchServer, (server) => server.removeProject(id)),
  commit: (_, { id }, { projects, instances }) => {
    projects.at({}).remove([id]);
    instances.at({}).refresh();
  },
});

export const StartInstances = Replica.mutation('StartInstances', {
  requires: { instances: Instances },
  args: Schema.Struct({
    ...StartAsked.fields,
    expected: Schema.Array(Schema.String),
  }),
  optimistic: ({ expected }, { instances }) => {
    for (const id of expected)
      instances.at({}).update(id, (draft) => {
        draft.status = 'Starting';
        draft.problem = null;
      });
  },
  run: ({ project, worktree, what, takeOver, rebuild }) =>
    Effect.flatMap(WorkbenchServer, (server) =>
      server.start({ project, worktree, what, takeOver, rebuild }),
    ),
  commit: (started, _, { instances }) => {
    instances.at({}).upsert(started);
    instances.at({}).refresh();
  },
});

export const StopInstances = Replica.mutation('StopInstances', {
  requires: { instances: Instances },
  args: Schema.Struct({
    ...StopAsked.fields,
    expected: Schema.Array(Schema.String),
  }),
  optimistic: ({ expected }, { instances }) => {
    for (const id of expected)
      instances.at({}).update(id, (draft) => {
        draft.status = 'Stopping';
      });
  },
  run: ({ project, worktree, what }) =>
    Effect.flatMap(WorkbenchServer, (server) =>
      server.stop({ project, worktree, what }),
    ),
  commit: (stopped, _, { instances }) => {
    instances.at({}).upsert(stopped);
    instances.at({}).refresh();
  },
});

export const DeleteInstance = Replica.mutation('DeleteInstance', {
  requires: { instances: Instances },
  args: InstanceAt,
  optimistic: ({ project, worktree, name }, { instances }) => {
    instances.at({}).update(`${project}/${worktree}/${name}`, (draft) => {
      draft.status = 'Stopping';
    });
  },
  run: (asked) =>
    Effect.flatMap(WorkbenchServer, (server) => server.deleteInstance(asked)),
  commit: (removed, _, { instances }) => {
    instances.at({}).remove(removed);
  },
});

type Rows<A> = ReplicaResult<ReadonlyArray<A>>;

export const rowsIn = <A>(read: Rows<A>): ReadonlyArray<A> =>
  read._tag === 'Pending' ? [] : (read.value ?? []);

export const workbenchLayer = Layer.mergeAll(
  Projects.layer,
  Instances.layer,
  Browsers.layer,
  ScenarioRuns.layer,
  WorkbenchScenarios.layer,
  WorkbenchApps.layer,
  WorkbenchLog.layer,
  Folders.layer,
);

export {
  currentInstance,
  inUseText,
  isAskedFor,
  isInUse,
  isOfTests,
  isUp,
  neededBy,
  outOfDate,
} from '../../../server/workbench/rpc/workbench/contract/index.js';
export type {
  App as WorkbenchApp,
  Asked,
  Browser as WorkbenchBrowser,
  BrowserAct,
  Instance as WorkbenchInstance,
  Project as WorkbenchProject,
  Scenario as WorkbenchScenario,
  ScenarioRun as WorkbenchScenarioRun,
  ScenarioSection as WorkbenchScenarioSection,
  ScenarioStep as WorkbenchScenarioStep,
  Worktree as WorkbenchWorktree,
} from '../../../server/workbench/rpc/workbench/contract/index.js';
