import type { App, Asked, Browser, Instance } from './index.js';

export const isUp = ({ status }: Pick<Instance, 'status'>) =>
  status === 'Running' || status === 'Starting';

export const isAskedFor = (
  asked: Asked,
  { name, app }: Pick<Instance, 'name' | 'app'>,
) => {
  if (asked._tag === 'All') return true;
  if (asked._tag === 'Instance') return name === asked.name;
  if (asked._tag === 'App') return app === asked.app;
  return app.startsWith(`${asked.group}/`);
};

export const isInUse = ({ usedBy }: Pick<Instance, 'usedBy'>) =>
  usedBy.length > 0;

export const isOfTests = (
  { scenario }: Pick<Browser, 'scenario'>,
  on: Pick<Instance, 'usedBy'>,
) => scenario !== null && isInUse(on);

export const inUseText = (names: ReadonlyArray<string>) =>
  `Tests are using ${names.length < 3 ? names.join(' and ') : `${names.length} apps here`}. Stop them first.`;

export const currentInstance = (
  instances: ReadonlyArray<Instance>,
  app: string,
): Instance | null =>
  instances
    .filter((instance) => instance.app === app)
    .toSorted(
      (a, b) => Number(isUp(b)) - Number(isUp(a)) || b.startedAt - a.startedAt,
    )[0] ?? null;

export const neededBy = (
  apps: ReadonlyArray<App>,
  instances: ReadonlyArray<Instance>,
  app: string,
): ReadonlyArray<string> => {
  const up = new Set(instances.filter(isUp).map((instance) => instance.app));
  return up.has(app)
    ? []
    : apps
        .filter(({ id, uses }) => up.has(id) && uses.includes(app))
        .map(({ name }) => name);
};

export const outOfDate = (
  instances: ReadonlyArray<Instance>,
  { status, uses }: Instance,
): ReadonlyArray<string> =>
  status === 'Running'
    ? uses
        .filter(({ app, url }) =>
          instances.some(
            (other) =>
              other.app === app && isUp(other) && other.address !== url,
          ),
        )
        .map(({ app }) => app)
    : [];
