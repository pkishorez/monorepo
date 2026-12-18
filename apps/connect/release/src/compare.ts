import { createHash } from 'node:crypto';
import { diffContract } from '@kestack/rpc-toolkit/snapshot';
import type { Contract, Live, Release } from './contracts.ts';

const FIRST = '1.0';

const fingerprintOf = (calls: Contract['calls']) =>
  createHash('sha256').update(JSON.stringify(calls)).digest('hex');

const bump = (version: string, breaks: boolean) => {
  const [major, minor] = version.split('.').map(Number);
  return breaks ? `${major! + 1}.0` : `${major}.${minor! + 1}`;
};

export const releasesOf = (
  live: Live[string] | undefined,
  { calls, releases }: Contract,
  { why, date }: Pick<Release, 'why' | 'date'>,
): ReadonlyArray<Release> => {
  const fingerprint = fingerprintOf(calls);
  if (live === undefined)
    return [{ version: FIRST, date, why, changes: [], fingerprint }];
  const past = releases.slice(
    0,
    releases.findIndex(({ version }) => version === live.version) + 1,
  );
  const changes = diffContract(live.calls, calls);
  if (changes.length === 0) return past;
  const breaks = changes.some(({ impact }) => impact === 'breaking');
  return [
    ...past,
    {
      version: bump(live.version, breaks),
      date,
      why,
      changes: changes.map(
        ({ impact, rpc, path, reason }) =>
          `${impact === 'breaking' ? 'break' : 'addition'}: ${[rpc, ...path].join('.')}: ${reason}`,
      ),
      fingerprint,
    },
  ];
};
