import { Effect, Layer, Schema } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import type { ReplicaResult } from '@kestack/replica-toolkit';
import {
  App,
  FolderList,
  Instance,
  InstancesChange,
  Project,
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
    }),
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

const starting = (instance: Instance): Instance =>
  instance.status === 'Running'
    ? { ...instance, status: 'Starting', output: '$ pnpm build' }
    : instance;

export const ChangeInstances = Replica.mutation('ChangeInstances', {
  requires: { instances: Instances },
  args: InstancesChange,
  optimistic: ({ added, changed, removed }, { instances }) => {
    const rows = instances.at({});
    for (const instance of added) rows.insert(starting(instance));
    for (const instance of changed)
      rows.update(instance.id, (draft) => {
        Object.assign(draft, starting(instance));
      });
    for (const id of removed) rows.delete(id);
  },
  run: (change) =>
    Effect.flatMap(WorkbenchServer, (server) => server.changeInstances(change)),
  commit: (_, { added, changed, removed }, { instances }) => {
    const rows = instances.at({});
    rows.upsert([...added, ...changed]);
    rows.remove(removed);
  },
});

type Rows<A> = ReplicaResult<ReadonlyArray<A>>;

export const rowsIn = <A>(read: Rows<A>): ReadonlyArray<A> =>
  read._tag === 'Pending' ? [] : (read.value ?? []);

export const workbenchLayer = Layer.mergeAll(
  Projects.layer,
  Instances.layer,
  WorkbenchApps.layer,
  Folders.layer,
);

export type {
  App as WorkbenchApp,
  Instance as WorkbenchInstance,
  InstancesChange,
  Project as WorkbenchProject,
  Worktree as WorkbenchWorktree,
} from '../../../server/workbench/rpc/workbench/contract/index.js';
