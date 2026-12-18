import { createHash } from 'node:crypto';
import { changesBetween } from './changes.js';
import type { Change, Contracts, Layer, Release } from './release.js';

const FIRST = '1.0.0';

const bump = (version: string, changes: ReadonlyArray<Change>): string => {
  const [major, minor, patch] = version.split('.').map(Number);
  if (changes.some(({ impact }) => impact === 'major'))
    return `${major! + 1}.0.0`;
  if (changes.length > 0) return `${major}.${minor! + 1}.0`;
  return `${major}.${minor}.${patch! + 1}`;
};

const hashOf = (contracts: Contracts): string =>
  createHash('sha256')
    .update(
      JSON.stringify(
        Object.entries(contracts).toSorted(([a], [b]) => (a < b ? -1 : 1)),
      ),
    )
    .digest('hex');

export interface NextRelease {
  readonly live: Layer | undefined;
  readonly contracts: Contracts;
  readonly dependsOn: Readonly<Record<string, string>>;
  readonly why: string;
  readonly date: string;
}

export const nextRelease = ({
  live,
  contracts,
  dependsOn,
  why,
  date,
}: NextRelease): Release => {
  const last = live?.releases.at(-1);
  const changes =
    live === undefined ? [] : changesBetween(live.contracts, contracts);
  return {
    version: last === undefined ? FIRST : bump(last.version, changes),
    dependsOn,
    date,
    why,
    changes,
    ...(Object.keys(contracts).length === 0
      ? {}
      : { contract: hashOf(contracts) }),
  };
};
