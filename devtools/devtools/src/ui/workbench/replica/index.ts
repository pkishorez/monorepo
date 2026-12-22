import { Effect, Layer, Schema } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import type { ReplicaResult } from '@kestack/replica-toolkit';
import { addedProject, INSTANCES, PROJECTS } from './dummy.js';
import { WorkbenchInstance, WorkbenchProject } from './rows.js';

const Projects = Replica.collection('workbench-projects', {
  schema: WorkbenchProject,
  id: 'id',
  sync: () =>
    Sync.snapshot<WorkbenchProject, never>({
      fetch: () => Effect.succeed(PROJECTS),
    }),
});

const Instances = Replica.collection('workbench-instances', {
  schema: WorkbenchInstance,
  id: 'id',
  sync: () =>
    Sync.snapshot<WorkbenchInstance, never>({
      fetch: () => Effect.succeed(INSTANCES),
    }),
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
  args: Schema.Struct({ id: Schema.String }),
  optimistic: ({ id }, { projects }) => {
    projects.at({}).insert(addedProject(id));
  },
  run: () => Effect.void,
  commit: (_, { id }, { projects }) => {
    projects.at({}).upsert([addedProject(id)]);
  },
});

export const RemoveProject = Replica.mutation('RemoveProject', {
  requires: { projects: Projects, instances: Instances },
  args: Schema.Struct({
    id: Schema.String,
    stopped: Schema.Array(WorkbenchInstance),
  }),
  optimistic: ({ id }, { projects }) => {
    projects.at({}).delete(id);
  },
  run: () => Effect.void,
  commit: (_, { id, stopped }, { projects, instances }) => {
    instances.at({}).upsert(stopped);
    projects.at({}).remove([id]);
  },
});

const starting = (instance: WorkbenchInstance): WorkbenchInstance =>
  instance.status === 'Running'
    ? { ...instance, status: 'Starting', output: '$ pnpm build' }
    : instance;

export const ChangeInstances = Replica.mutation('ChangeInstances', {
  requires: { instances: Instances },
  args: Schema.Struct({
    added: Schema.Array(WorkbenchInstance),
    changed: Schema.Array(WorkbenchInstance),
    removed: Schema.Array(Schema.String),
  }),
  optimistic: ({ added, changed, removed }, { instances }) => {
    const rows = instances.at({});
    for (const instance of added) rows.insert(starting(instance));
    for (const instance of changed)
      rows.update(instance.id, (draft) => {
        Object.assign(draft, starting(instance));
      });
    for (const id of removed) rows.delete(id);
  },
  run: ({ added, changed }) =>
    Effect.sleep(
      [...added, ...changed].some(({ status }) => status === 'Running')
        ? '1200 millis'
        : '0 millis',
    ),
  commit: (_, { added, changed, removed }, { instances }) => {
    const rows = instances.at({});
    rows.upsert([...added, ...changed]);
    rows.remove(removed);
  },
});

type Rows<A> = ReplicaResult<ReadonlyArray<A>>;

export const rowsIn = <A>(read: Rows<A>): ReadonlyArray<A> =>
  read._tag === 'Pending' ? [] : (read.value ?? []);

export const workbenchLayer = Layer.mergeAll(Projects.layer, Instances.layer);

export type InstancesChange = typeof ChangeInstances.args.Type;

export type {
  WorkbenchApp,
  WorkbenchInstance,
  WorkbenchProject,
} from './rows.js';
