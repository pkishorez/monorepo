import { createHash } from 'node:crypto';
import type { Definition } from '@kestack/workbench';

export type App = Definition['apps'][string];
export type Way = App['ways'][number];

export interface Place {
  readonly project: string;
  readonly worktree: string;
  readonly path: string;
}

const DOMAIN = 'kishore.computer';
const FIRST_PORT = 20_000;
const PORTS = 12_000;

const label = (name: string) =>
  name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .slice(0, 63)
    .replaceAll(/^-|-$/g, '');

export const appsUsedBy = ({ env, run }: Way): ReadonlyArray<string> => [
  ...new Set(
    [
      ...Object.values(env),
      ...(run._tag === 'StaticSite' ? Object.values(run.routes) : []),
    ].flatMap((given) =>
      typeof given !== 'string' && given._tag === 'Reference'
        ? [given.app]
        : [],
    ),
  ),
];

export const instanceName = (id: string, { ways }: App, way: Way) =>
  ways.length === 1
    ? id.replace('/', '-')
    : `${id.replace('/', '-')}-${way.name}`;

export const isWebApp = ({ run }: Way) =>
  run._tag === 'StaticSite' || run.serves === 'web-app';

export const placeName = (
  { project, worktree }: Place,
  { name, group, instances }: App,
  instance: string,
) => {
  const first =
    instances === 'many-per-worktree'
      ? `${name}-${instance.split('-').at(-1)}`
      : name;
  return [first, group, label(worktree), label(project)]
    .filter((part) => part !== null)
    .join('.');
};

export const hostFor = (
  place: Place,
  app: App,
  way: Way,
  instance: string,
): string | null => {
  if (way.run._tag === 'Command' && !way.run.serves) return null;
  if (way.run._tag === 'Command' && way.run.address !== undefined)
    return way.run.address;
  return `${placeName(place, app, instance)}.${DOMAIN}`;
};

export const portFor = ({ project, worktree }: Place, instance: string) =>
  FIRST_PORT +
  (createHash('sha256')
    .update(`${project}/${worktree}/${instance}`)
    .digest()
    .readUInt32BE() %
    PORTS);
