import {
  type ContractChange,
  diffContract,
} from '@kestack/rpc-toolkit/snapshot';
import type {
  Contract,
  Contracts,
  LiveContract,
  LiveContracts,
  Version,
  Versions,
} from './schema.ts';

const bump = (version: string, isMajor: boolean) => {
  const [major, minor] = version.split('.').map(Number);
  return isMajor ? `${major! + 1}.0` : `${major}.${minor! + 1}`;
};

const describe = ({ rpc, path, reason }: ContractChange) =>
  `${[rpc, ...path].join('.')}: ${reason}`;

const differenceFrom = (
  live: LiveContract | undefined,
  here: Contract,
): Version | undefined => {
  const newest = live?.versions[0];
  if (live === undefined || newest === undefined)
    return { version: '1.0', date: null, changes: [], breaks: [] };
  const changes = diffContract(live.calls, here.calls);
  const moved =
    live.address === here.address
      ? []
      : [`the address changed from ${live.address} to ${here.address}`];
  if (changes.length === 0 && moved.length === 0) return undefined;
  const listed = (impact: ContractChange['impact']) =>
    changes.filter((change) => change.impact === impact).map(describe);
  const breaks = [...moved, ...listed('breaking')];
  return {
    version: bump(newest.version, breaks.length > 0),
    date: null,
    changes: listed('quiet'),
    breaks,
  };
};

const nextVersions = (
  live: LiveContract | undefined,
  here: Contract,
): Versions => {
  const released = live?.versions ?? [];
  const difference = differenceFrom(live, here);
  return difference === undefined ? released : [difference, ...released];
};

const liveContracts = (
  production: LiveContracts | null,
  here: Contracts,
): LiveContracts => {
  if (production !== null) return production;
  if (Object.values(here).every(({ versions }) => versions.length <= 1))
    return {};
  throw new Error(
    'Production did not answer, so there is nothing to count the versions from',
  );
};

export const nextVersionsOfAll = (
  production: LiveContracts | null,
  here: Contracts,
): Readonly<Record<string, Versions>> => {
  const live = liveContracts(production, here);
  const gone = Object.keys(live).filter((name) => here[name] === undefined);
  if (gone.length > 0)
    throw new Error(
      `Live in production, and gone from src/: ${gone.join(', ')}`,
    );
  return Object.fromEntries(
    Object.entries(here).map(([name, contract]) => [
      name,
      nextVersions(live[name], contract),
    ]),
  );
};
