import { diffContract } from '@kestack/rpc-toolkit/snapshot';
import type { Change, Contracts } from './release.js';

const IMPACT = { breaking: 'major', quiet: 'minor' } as const;

export const changesBetween = (
  before: Contracts,
  after: Contracts,
): ReadonlyArray<Change> => {
  const names = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return names.toSorted().flatMap((name) =>
    diffContract(before[name] ?? {}, after[name] ?? {}).map(
      ({ impact, rpc, path, reason }) => ({
        impact: IMPACT[impact],
        where: [name, rpc, ...path].join('.'),
        what: reason,
      }),
    ),
  );
};

export const lineOf = ({ impact, where, what }: Change): string =>
  `${where}: ${what} (${impact})`;
