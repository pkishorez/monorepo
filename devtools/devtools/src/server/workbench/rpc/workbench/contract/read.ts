import type { App, Instance } from './index.js';

export const isUp = ({ status }: Pick<Instance, 'status'>) =>
  status === 'Running' || status === 'Starting';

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
