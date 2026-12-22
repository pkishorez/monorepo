import type {
  InstancesChange,
  WorkbenchInstance,
} from '../../../../replica/index.js';
import { isUp } from '../../../shared/index.js';
import type { Place } from './place.js';

const BUILT = '$ pnpm build\n✓ built in 1.2s\n$ pnpm start\nReady';

const running = (instance: WorkbenchInstance): WorkbenchInstance => ({
  ...instance,
  status: 'Running',
  output: BUILT,
});

const stopped = (instance: WorkbenchInstance): WorkbenchInstance => ({
  ...instance,
  status: 'Stopped',
});

const change = (
  { instances }: Place,
  next: ReadonlyArray<WorkbenchInstance>,
): InstancesChange => ({
  added: next.filter(({ id }) => !instances.some((had) => had.id === id)),
  changed: next.filter(({ id }) => instances.some((had) => had.id === id)),
  removed: [],
});

const newInstance = (
  { project, worktree, apps, instances }: Place,
  app: string,
  way: string | null,
): WorkbenchInstance => {
  const isMany =
    apps.find(({ id }) => id === app)?.instances === 'many-per-worktree';
  const base = app.replace('/', '-');
  const numbers = instances
    .filter((instance) => instance.app === app)
    .map(({ name }) => Number(name.slice(base.length + 1)));
  const name = isMany
    ? `${base}-${Math.max(0, ...numbers) + 1}`
    : way === null
      ? base
      : `${base}-${way}`;
  return {
    id: `${project}/${worktree}/${name}`,
    project,
    worktree,
    name,
    app,
    way,
    status: 'Stopped',
    output: '',
  };
};

const everythingUsed = (place: Place, app: string): ReadonlyArray<string> => {
  const uses = place.apps.find(({ id }) => id === app)?.uses ?? [];
  return [
    ...new Set(uses.flatMap((used) => [...everythingUsed(place, used), used])),
  ];
};

const instanceToStart = (place: Place, app: string) =>
  place.instances.find((instance) => instance.app === app) ??
  newInstance(
    place,
    app,
    place.apps.find(({ id }) => id === app)?.ways[0] ?? null,
  );

const isAppUp = ({ instances }: Place, app: string) =>
  instances.some((instance) => instance.app === app && isUp(instance));

const started = (
  place: Place,
  instance: WorkbenchInstance,
): InstancesChange => {
  const used = everythingUsed(place, instance.app)
    .filter((app) => !isAppUp(place, app))
    .map((app) => running(instanceToStart(place, app)));
  const otherWay =
    instance.way === null
      ? []
      : place.instances
          .filter(
            (other) =>
              other.app === instance.app &&
              other.way !== instance.way &&
              isUp(other),
          )
          .map(stopped);
  return change(place, [...used, ...otherWay, running(instance)]);
};

const NOTHING: InstancesChange = { added: [], changed: [], removed: [] };

const named = ({ instances }: Place, name: string) =>
  instances.find((instance) => instance.name === name);

export const appStarted = (
  place: Place,
  app: string,
  way: string | null,
): InstancesChange => {
  const instance = newInstance(place, app, way);
  return started(place, named(place, instance.name) ?? instance);
};

export const instanceStarted = (place: Place, name: string) => {
  const instance = named(place, name);
  return instance === undefined ? NOTHING : started(place, instance);
};

export const instanceStopped = (place: Place, name: string) => {
  const instance = named(place, name);
  return instance === undefined ? NOTHING : change(place, [stopped(instance)]);
};

export const instanceDeleted = (place: Place, name: string) => {
  const instance = named(place, name);
  return instance === undefined
    ? NOTHING
    : { ...NOTHING, removed: [instance.id] };
};

export const allStarted = (place: Place) =>
  change(
    place,
    place.apps
      .filter(({ id }) => !isAppUp(place, id))
      .map(({ id }) => running(instanceToStart(place, id))),
  );

export const allStopped = (place: Place) =>
  change(place, place.instances.filter(isUp).map(stopped));
