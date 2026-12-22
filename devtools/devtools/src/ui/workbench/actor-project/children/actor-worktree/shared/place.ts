import type { ReplicaResult } from '@kestack/replica-toolkit';
import { rowsIn } from '../../../../replica/index.js';
import type {
  WorkbenchApp,
  WorkbenchInstance,
  WorkbenchProject,
} from '../../../../replica/index.js';
import { isUp } from '../../../shared/index.js';
import type { Summary } from '../../../shared/index.js';

interface Seen {
  readonly props: { readonly project: string; readonly worktree: string };
  readonly data: {
    readonly projects: {
      readonly value: ReplicaResult<ReadonlyArray<WorkbenchProject>>;
    };
    readonly apps: {
      readonly value: ReplicaResult<
        { readonly apps: ReadonlyArray<WorkbenchApp> },
        { readonly message: string }
      >;
    };
    readonly instances: {
      readonly value: ReplicaResult<ReadonlyArray<WorkbenchInstance>>;
    };
  };
}

export interface Place {
  readonly project: string;
  readonly worktree: string;
  readonly title: string;
  readonly apps: ReadonlyArray<WorkbenchApp>;
  readonly instances: ReadonlyArray<WorkbenchInstance>;
}

const worktreeIn = ({ props, data }: Seen) =>
  rowsIn(data.projects.value)
    .find(({ id }) => id === props.project)
    ?.worktrees.find(({ id }) => id === props.worktree);

const appsRead = ({ data }: Seen) =>
  data.apps.value._tag === 'Pending' ? null : data.apps.value.value;

export const placeIn = (seen: Seen): Place => ({
  ...seen.props,
  title: worktreeIn(seen)?.name ?? seen.props.worktree,
  apps: appsRead(seen)?.apps ?? [],
  instances: rowsIn(seen.data.instances.value).filter(
    (instance) =>
      instance.project === seen.props.project &&
      instance.worktree === seen.props.worktree,
  ),
});

export type Shown =
  | { readonly _tag: 'Loading' }
  | { readonly _tag: 'Gone' }
  | { readonly _tag: 'Unreachable'; readonly message: string }
  | { readonly _tag: 'NoWorkbench'; readonly path: string }
  | { readonly _tag: 'Apps'; readonly unreadable: string | null };

export const worktreeShown = (seen: Seen): Shown => {
  const { projects, apps } = seen.data;
  if (projects.value._tag === 'Pending') return { _tag: 'Loading' };
  if (projects.value._tag === 'Failure' && projects.value.value === null)
    return { _tag: 'Unreachable', message: projects.value.error.message };
  const worktree = worktreeIn(seen);
  if (worktree === undefined) return { _tag: 'Gone' };
  if (!worktree.hasWorkbench)
    return { _tag: 'NoWorkbench', path: worktree.path };
  if (apps.value._tag === 'Pending') return { _tag: 'Loading' };
  return {
    _tag: 'Apps',
    unreadable: apps.value._tag === 'Failure' ? apps.value.error.message : null,
  };
};

export interface AppCard {
  readonly app: WorkbenchApp;
  readonly instances: ReadonlyArray<WorkbenchInstance>;
}

export interface AppGroup {
  readonly name: string | null;
  readonly cards: ReadonlyArray<AppCard>;
}

export const appGroups = ({
  apps,
  instances,
}: Place): ReadonlyArray<AppGroup> =>
  [...new Set(apps.map(({ group }) => group))].map((name) => ({
    name,
    cards: apps
      .filter(({ group }) => group === name)
      .map((app) => ({
        app,
        instances: instances.filter((instance) => instance.app === app.id),
      })),
  }));

export const latestInstance = ({ instances }: AppCard) =>
  instances.find(isUp) ??
  instances.find(({ status }) => status === 'Failed') ??
  instances[0] ??
  null;

export const instanceTitle = (
  { name, instances }: WorkbenchApp,
  instance: WorkbenchInstance,
) =>
  instances === 'many-per-worktree'
    ? `${name} ${instance.name.split('-').at(-1)}`
    : name;

export const instanceStatus = (
  { apps, instances }: Place,
  instance: WorkbenchInstance,
): Pick<Summary, 'tone' | 'text'> => {
  if (instance.status === 'Failed') return { tone: 'failed', text: 'Failed' };
  if (instance.status === 'Starting')
    return { tone: 'busy', text: 'Starting…' };
  if (instance.status === 'Stopped') return { tone: 'idle', text: 'Stopped' };
  const missing = apps
    .find(({ id }) => id === instance.app)
    ?.uses.find(
      (used) => !instances.some((other) => other.app === used && isUp(other)),
    );
  return missing === undefined
    ? { tone: 'ready', text: 'Running' }
    : {
        tone: 'busy',
        text: `Running, but ${apps.find(({ id }) => id === missing)?.name ?? missing} is stopped`,
      };
};
