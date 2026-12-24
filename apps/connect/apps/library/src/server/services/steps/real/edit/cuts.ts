import type { FoundCut } from '../../services/editor/contract/index.ts';
import type { Amount, Cut } from './plan.ts';

const STRENGTH = { Fillers: 0, Light: 1, Normal: 2, Heavy: 3 } as const;
const FIRST = { Ad: 0, Ask: 1, FillerTalk: 2 } as const;

const cutStrength = ({ kind, lightest }: FoundCut) =>
  kind === 'FillerTalk'
    ? Math.max(STRENGTH.Normal, STRENGTH[lightest])
    : STRENGTH.Light;

const joined = (one: Cut, other: Cut): Cut => ({
  from: one.from,
  to: Math.max(one.to, other.to),
  kind: FIRST[other.kind] < FIRST[one.kind] ? other.kind : one.kind,
  reason:
    one.reason === other.reason ? one.reason : `${one.reason}; ${other.reason}`,
});

export const cutsAt = (
  found: ReadonlyArray<FoundCut>,
  amount: Amount,
): ReadonlyArray<Cut> =>
  found
    .filter((cut) => cutStrength(cut) <= STRENGTH[amount])
    .map(({ from, to, kind, reason }): Cut => ({ from, to, kind, reason }))
    .sort((one, other) => one.from - other.from || one.to - other.to)
    .reduce<ReadonlyArray<Cut>>((all, cut) => {
      const last = all.at(-1);
      return last === undefined || cut.from > last.to
        ? [...all, cut]
        : [...all.slice(0, -1), joined(last, cut)];
    }, []);
