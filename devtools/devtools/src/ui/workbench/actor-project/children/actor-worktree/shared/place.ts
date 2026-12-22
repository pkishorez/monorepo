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
    readonly instances: {
      readonly value: ReplicaResult<ReadonlyArray<WorkbenchInstance>>;
    };
  };
}

export interface Place {
  readonly project: string;
  readonly worktree: string;
  readonly branch: string;
  readonly apps: ReadonlyArray<WorkbenchApp>;
  readonly instances: ReadonlyArray<WorkbenchInstance>;
}

export const placeIn = ({ props, data }: Seen): Place => {
  const project = rowsIn(data.projects.value).find(
    ({ id }) => id === props.project,
  );
  return {
    ...props,
    branch:
      project?.worktrees.find(({ id }) => id === props.worktree)?.branch ??
      props.worktree,
    apps: project?.apps ?? [],
    instances: rowsIn(data.instances.value).filter(
      (instance) =>
        instance.project === props.project &&
        instance.worktree === props.worktree,
    ),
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
        instances: instances.filter((instance) => instance.app === app.name),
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
    ? instance.name.replace(`${name}-`, `${name} `)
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
    .find(({ name }) => name === instance.app)
    ?.uses.find(
      (used) => !instances.some((other) => other.app === used && isUp(other)),
    );
  return missing === undefined
    ? { tone: 'ready', text: 'Running' }
    : { tone: 'busy', text: `Running, but ${missing} is stopped` };
};
