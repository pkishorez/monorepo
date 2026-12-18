import { isDeepStrictEqual } from 'node:util';
import { releasesOf } from './compare.ts';
import type { Contract, Live } from './contracts.ts';

type Contracts = Readonly<Record<string, Contract>>;

export const isFirst = (contracts: Contracts) =>
  Object.values(contracts).every(({ releases }) => releases.length <= 1);

const problemIn = (
  name: string,
  live: Live[string] | undefined,
  contract: Contract,
) => {
  const { releases } = contract;
  const newest = releases.at(-1);
  if (
    live !== undefined &&
    !releases.some(({ version }) => version === live.version)
  )
    return `${name}: ${live.version} is live, and its entry is gone. Put it back`;
  return newest !== undefined &&
    isDeepStrictEqual(releases, releasesOf(live, contract, newest))
    ? undefined
    : `${name}: its releases do not match its calls. Run pnpm -F @kestack/connect-release release ${name} --why "The reason"`;
};

export const check = (
  live: Live | null,
  contracts: Contracts,
): ReadonlyArray<string> => {
  if (live === null && !isFirst(contracts))
    return ['Production could not be reached, so nothing was checked'];
  const known = live ?? {};
  return [
    ...Object.keys(known)
      .filter((name) => contracts[name] === undefined)
      .map((name) => `${name}: it is live, and it is gone from here`),
    ...Object.entries(contracts).flatMap(
      ([name, contract]) => problemIn(name, known[name], contract) ?? [],
    ),
  ];
};
