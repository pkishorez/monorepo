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

export const MISSING_NOTES = 'Missing notes';

export const versionsWithoutWhy = (
  contracts: Readonly<Record<string, Versions>>,
): ReadonlyArray<string> =>
  Object.entries(contracts).flatMap(([name, versions]) =>
    versions
      .filter(({ why }) => ['', MISSING_NOTES].includes(why.trim()))
      .map(({ version }) => `${name} ${version}`),
  );

const isSameVersion = (a: Version) => (b: Version) =>
  a.version === b.version &&
  a.changes.join('\n') === b.changes.join('\n') &&
  a.breaks.join('\n') === b.breaks.join('\n');

const bump = (version: string, isMajor: boolean) => {
  const [major, minor] = version.split('.').map(Number);
  return isMajor ? `${major! + 1}.0` : `${major}.${minor! + 1}`;
};

const describe = ({ rpc, path, reason }: ContractChange) =>
  `${[rpc, ...path].join('.')}: ${reason}`;

const differenceFrom = (
  live: LiveContract | undefined,
  here: Contract,
): Pick<Version, 'version' | 'changes' | 'breaks'> | undefined => {
  const newest = live?.versions[0];
  if (live === undefined || newest === undefined)
    return { version: '1.0', changes: [], breaks: [] };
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
    changes: listed('quiet'),
    breaks,
  };
};

const nextVersions = (
  live: LiveContract | undefined,
  here: Contract,
): Versions => {
  const released = live?.versions ?? [];
  const kept = released.map((version) => ({
    ...version,
    why: here.versions.find(isSameVersion(version))?.why ?? version.why,
  }));
  const difference = differenceFrom(live, here);
  if (difference === undefined) return kept;
  const draft = here.versions.find(
    (version) => !released.some(isSameVersion(version)),
  );
  return [
    {
      version: difference.version,
      date: null,
      why: draft?.why ?? MISSING_NOTES,
      changes: difference.changes,
      breaks: difference.breaks,
    },
    ...kept,
  ];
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
