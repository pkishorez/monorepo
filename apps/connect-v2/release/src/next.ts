import { createHash } from 'node:crypto';
import { type Changes, changesBetween } from './changes.js';
import { rangeOf } from './fits.js';
import type { Contracts, Layer, Release } from './release.js';

const FIRST = '1.0.0';

const bump = (version: string, { breaks, quiet }: Changes): string => {
  const [major, minor, patch] = version.split('.').map(Number);
  if (breaks.length > 0) return `${major! + 1}.0.0`;
  if (quiet.length > 0) return `${major}.${minor! + 1}.0`;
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
  readonly above:
    | { readonly name: string; readonly version: string }
    | undefined;
  readonly why: string;
  readonly date: string;
}

export const nextRelease = ({
  live,
  contracts,
  above,
  why,
  date,
}: NextRelease): Release => {
  const last = live?.releases.at(-1);
  const changes = changesBetween(live?.contracts ?? {}, contracts);
  return {
    version: last === undefined ? FIRST : bump(last.version, changes),
    ...(above === undefined
      ? {}
      : { dependsOn: { [above.name]: rangeOf(above.version) } }),
    date,
    why,
    breaks: changes.breaks,
    ...(Object.keys(contracts).length === 0
      ? {}
      : { contract: hashOf(contracts) }),
  };
};
