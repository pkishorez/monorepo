import { join } from 'node:path';

const BUILT = join(import.meta.dirname, '../../../dist');

interface Release {
  readonly reset: number;
  readonly startsWith?: string;
}

const HEALTHY: Release = { reset: 0 };

const STOPS_AT_ONCE: Release = {
  reset: 0,
  startsWith: `throw new Error('This version is broken');`,
};

export const WEBSITES = {
  'ui-to-update': { first: HEALTHY, second: HEALTHY, third: HEALTHY },
  'ui-to-rescue': {
    first: HEALTHY,
    broken: STOPS_AT_ONCE,
    fixed: { reset: 1 },
  },
} as const satisfies Record<string, Record<string, Release>>;

export type Website = keyof typeof WEBSITES;

export type Version<W extends Website = Website> = {
  [K in W]: keyof (typeof WEBSITES)[K] & string;
}[W];

export const releasesOf = (website: Website) =>
  Object.entries<Release>(WEBSITES[website]);

export const isWebsite = (name: string | undefined): name is Website =>
  name !== undefined && name in WEBSITES;

export const folderFor = (website: Website, version: string) =>
  join(BUILT, website, version);

export const onlineFolder = (website: Website) =>
  join(BUILT, website, 'online');

export const scriptNames = (version: string) =>
  `assets/index-${version}-[hash].js`;

export const versionInScript = (address: string) =>
  /\/assets\/index-([a-z]+)-/.exec(address)?.[1] ?? null;
