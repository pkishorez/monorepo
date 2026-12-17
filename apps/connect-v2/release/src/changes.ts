import { diffContract } from '@kestack/rpc-toolkit/snapshot';
import type { Contracts } from './release.js';

export interface Changes {
  readonly breaks: ReadonlyArray<string>;
  readonly quiet: ReadonlyArray<string>;
}

export const changesBetween = (
  before: Contracts,
  after: Contracts,
): Changes => {
  const names = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  const changes = names.toSorted().flatMap((name) =>
    diffContract(before[name] ?? {}, after[name] ?? {}).map(
      ({ impact, rpc, path, reason }) => ({
        impact,
        line: `${[name, rpc, ...path].join('.')}: ${reason}`,
      }),
    ),
  );
  const linesOf = (wanted: 'breaking' | 'quiet') =>
    changes.filter(({ impact }) => impact === wanted).map(({ line }) => line);
  return { breaks: linesOf('breaking'), quiet: linesOf('quiet') };
};
