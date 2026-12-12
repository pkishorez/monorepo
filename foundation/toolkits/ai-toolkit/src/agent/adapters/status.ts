import type { Effort } from '../contract/index.ts';

const EFFORTS: ReadonlyArray<Effort> = [
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
];

export const effortsOf = (
  efforts: ReadonlyArray<string>,
): ReadonlyArray<Effort> =>
  EFFORTS.filter((effort) => efforts.includes(effort));
