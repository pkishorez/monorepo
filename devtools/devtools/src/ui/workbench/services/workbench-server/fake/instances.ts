import {
  currentInstance,
  isUp,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';
import type {
  App,
  Asked,
  Instance,
  StartAsked,
  StopAsked,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';

export const placeNameIn = ({
  project,
  worktree,
  name,
}: Pick<Instance, 'project' | 'worktree' | 'name'>) =>
  `${name}.${worktree}.${project}`;

type Instances = ReadonlyArray<Instance>;

export const withStatus = (
  instances: Instances,
  ids: ReadonlyArray<string>,
  status: Instance['status'],
  problem: string | null = null,
): Instances =>
  instances.map((one) =>
    ids.includes(one.id) ? { ...one, status, problem } : one,
  );

const instanceNamed = (
  here: Instances,
  { id, instances, ways }: App,
  way: string,
) => {
  const base = id.replace('/', '-');
  if (instances === 'many-per-worktree')
    return `${base}-${here.filter(({ app }) => app === id).length + 1}`;
  return ways.length === 1 ? base : `${base}-${way}`;
};

const chosen = (
  here: Instances,
  apps: ReadonlyArray<App>,
  what: Asked,
): ReadonlyArray<Pick<Instance, 'app' | 'way' | 'name'>> => {
  const first = (app: App, way: string) => ({
    app: app.id,
    way,
    name: instanceNamed(here, app, way),
  });
  if (what._tag === 'Instance')
    return here.filter(({ name }) => name === what.name);
  if (what._tag === 'App')
    return apps
      .filter(({ id }) => id === what.app)
      .map((app) => first(app, what.way));
  return apps
    .filter(
      ({ id, group, onlyForTests }) =>
        !onlyForTests &&
        (what._tag === 'All' || group === what.group) &&
        !here.some((one) => one.app === id && isUp(one)),
    )
    .map(
      (app) =>
        currentInstance(here, app.id) ??
        first(app, app.ways[0]?.name ?? 'default'),
    );
};

export const withStarted = (
  all: Instances,
  apps: ReadonlyArray<App>,
  { project, worktree, what }: StartAsked,
) => {
  const isHere = (one: Instance) =>
    one.project === project && one.worktree === worktree;
  const here = all.filter(isHere);
  const at = Math.max(0, ...all.map(({ startedAt }) => startedAt)) + 1;
  const rows = chosen(here, apps, what).map(({ app, way, name }): Instance => ({
    id: `${project}/${worktree}/${name}`,
    project,
    worktree,
    name,
    app,
    way,
    status: 'Starting',
    problem: null,
    address:
      apps.find(({ id }) => id === app)?.ways.find((one) => one.name === way)
        ?.address ?? null,
    placeName: placeNameIn({ project, worktree, name }),
    uses: [],
    startedAt: at,
    isForTests: false,
    usedBy: [],
  }));
  const started = rows.map(({ id }) => id);
  const isReplaced = (one: Instance) =>
    rows.some(
      ({ id, app, address }) =>
        one.id !== id &&
        isUp(one) &&
        ((isHere(one) &&
          one.app === app &&
          !apps.some(
            (known) =>
              known.id === app && known.instances === 'many-per-worktree',
          )) ||
          (address !== null && one.address === address)),
    );
  return {
    started,
    instances: [
      ...all
        .filter(({ id }) => !started.includes(id))
        .map((one) =>
          isReplaced(one)
            ? { ...one, status: 'Stopped' as const, address: null }
            : one,
        ),
      ...rows,
    ],
  };
};

export const withStopped = (
  all: Instances,
  { project, worktree, what }: StopAsked,
) => {
  const stopped = all
    .filter(
      (one) =>
        one.project === project &&
        one.worktree === worktree &&
        isUp(one) &&
        (what._tag === 'All' ||
          (what._tag === 'Instance' && what.name === one.name) ||
          (what._tag === 'App' && what.app === one.app) ||
          (what._tag === 'Group' && one.app.startsWith(`${what.group}/`))),
    )
    .map(({ id }) => id);
  return { stopped, instances: withStatus(all, stopped, 'Stopped') };
};
