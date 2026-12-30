import type { ReplicaResult } from '@kestack/replica-toolkit';
import {
  currentInstance,
  isUp,
  neededBy,
  outOfDate,
  rowsIn,
} from '../../../../replica/index.js';
import type {
  WorkbenchApp,
  WorkbenchBrowser,
  WorkbenchInstance,
  WorkbenchProject,
} from '../../../../replica/index.js';
import { summary } from '../../../shared/index.js';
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
    readonly browsers: {
      readonly value: ReplicaResult<ReadonlyArray<WorkbenchBrowser>>;
    };
  };
}

export interface Place {
  readonly project: string;
  readonly worktree: string;
  readonly title: string;
  readonly apps: ReadonlyArray<WorkbenchApp>;
  readonly instances: ReadonlyArray<WorkbenchInstance>;
  readonly browsers: ReadonlyArray<WorkbenchBrowser>;
}

const worktreeIn = ({ props, data }: Seen) =>
  rowsIn(data.projects.value)
    .find(({ id }) => id === props.project)
    ?.worktrees.find(({ id }) => id === props.worktree);

const appsRead = ({ data }: Seen) =>
  data.apps.value._tag === 'Pending' ? null : data.apps.value.value;

const isHere =
  ({ props }: Seen) =>
  (one: { readonly project: string; readonly worktree: string }) =>
    one.project === props.project && one.worktree === props.worktree;

export const placeIn = (seen: Seen): Place => ({
  ...seen.props,
  title: worktreeIn(seen)?.name ?? seen.props.worktree,
  apps: appsRead(seen)?.apps ?? [],
  instances: rowsIn(seen.data.instances.value).filter(isHere(seen)),
  browsers: rowsIn(seen.data.browsers.value).filter(isHere(seen)),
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

export const appCards = ({ apps, instances }: Place): ReadonlyArray<AppCard> =>
  apps.map((app) => ({
    app,
    instances: instances.filter((instance) => instance.app === app.id),
  }));

export const appGroups = (place: Place): ReadonlyArray<AppGroup> => {
  const cards = appCards(place).filter(({ app }) => !app.onlyForTests);
  return [...new Set(cards.map(({ app }) => app.group))].map((name) => ({
    name,
    cards: cards.filter(({ app }) => app.group === name),
  }));
};

export const appsForTests = (place: Place, name: string | null) =>
  appCards(place).filter(
    ({ app, instances }) =>
      app.onlyForTests && app.group === name && instances.length > 0,
  );

export const latestInstance = ({ app, instances }: AppCard) =>
  currentInstance(instances, app.id);

export const runningText = ({ instances }: Place) => {
  const forTests = instances.filter(
    (one) => one.isForTests && isUp(one),
  ).length;
  const { text } = summary(instances);
  return forTests === 0 ? text : `${text} · ${forTests} for tests`;
};

export type GroupState = 'None' | 'Some' | 'All';

export const groupState = (cards: ReadonlyArray<AppCard>): GroupState => {
  const up = cards.filter(({ instances }) => instances.some(isUp)).length;
  return up === 0 ? 'None' : up === cards.length ? 'All' : 'Some';
};

const listed = (names: ReadonlyArray<string>) =>
  names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

export const neededText = (
  { apps, instances }: Place,
  { app }: AppCard,
): string | null => {
  const needing = neededBy(apps, instances, app.id);
  return needing.length === 0
    ? null
    : `${listed(needing)} ${needing.length === 1 ? 'needs' : 'need'} this`;
};

export const instanceTitle = (
  { name, instances }: WorkbenchApp,
  instance: WorkbenchInstance,
) =>
  instances === 'many-per-worktree'
    ? `${name} ${instance.name.split('-').at(-1)}`
    : name;

export const browsersIn = (
  { browsers }: Place,
  { name }: WorkbenchInstance,
): ReadonlyArray<WorkbenchBrowser> =>
  browsers
    .filter(({ instance }) => instance === name)
    .toSorted((a, b) => a.number - b.number);

const appName = ({ apps }: Place, id: string) =>
  apps.find((app) => app.id === id)?.name ?? id;

export const instanceStatus = (
  place: Place,
  instance: WorkbenchInstance,
): Pick<Summary, 'tone' | 'text'> => {
  if (instance.status === 'Failed') return { tone: 'failed', text: 'Failed' };
  if (instance.status === 'Starting')
    return { tone: 'busy', text: 'Starting…' };
  if (instance.status === 'Stopping')
    return { tone: 'busy', text: 'Stopping…' };
  if (instance.status === 'Stopped') return { tone: 'idle', text: 'Stopped' };
  const [moved] = outOfDate(place.instances, instance);
  return {
    tone: 'ready',
    text:
      moved === undefined
        ? 'Running'
        : `Running · Restart it to use the new ${appName(place, moved)}`,
  };
};

export const instanceNote = (
  place: Place,
  card: AppCard,
  instance: WorkbenchInstance,
): { readonly text: string | null; readonly isAbout: boolean } => {
  const { text } = instanceStatus(place, instance);
  const said = [
    text === 'Running' || text === 'Stopped' ? null : text,
    isUp(instance) && card.app.ways[0]?.name !== instance.way
      ? instance.way
      : null,
    neededText(place, card),
  ].filter((part) => part !== null);
  return said.length > 0
    ? { text: said.join(' · '), isAbout: false }
    : {
        text: card.app.instances === 'one-per-worktree' ? card.app.about : null,
        isAbout: true,
      };
};

export const missingApps = (
  place: Place,
  instance: WorkbenchInstance,
): string | null => {
  const missing = place.apps
    .filter(({ id }) => id === instance.app)
    .flatMap(({ uses }) => uses)
    .filter(
      (used) =>
        !place.instances.some((other) => other.app === used && isUp(other)),
    )
    .map((id) => appName(place, id));
  return !isUp(instance) || missing.length === 0
    ? null
    : `Needs ${listed(missing)}, not running`;
};
