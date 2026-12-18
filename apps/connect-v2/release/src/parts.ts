import { rangeOf } from './fits.js';
import type { Releases } from './release.js';

const DEPENDS_ON: Readonly<Record<string, ReadonlyArray<string>>> = {
  'cloud-launcher': [],
  'cloud-connect': [],
  launcher: ['cloud-launcher'],
  connect: ['cloud-connect', 'launcher'],
};

const APP = ['connect'];

const STABLE = ['cloud-launcher', 'launcher'];

export const dependenciesOf = (name: string): ReadonlyArray<string> =>
  DEPENDS_ON[name] ?? APP;

export const isStable = (name: string): boolean => STABLE.includes(name);

const everyInstalled = (version: string) => `${version.split('.')[0]}.0.x`;

const rangeFor = (name: string, version: string) =>
  name === 'launcher' ? everyInstalled(version) : rangeOf(version);

export const dependsOnIn = (
  name: string,
  here: Releases,
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    dependenciesOf(name).flatMap((other) => {
      const version = here[other]?.releases.at(-1)?.version;
      return version === undefined ? [] : [[other, rangeFor(other, version)]];
    }),
  );
