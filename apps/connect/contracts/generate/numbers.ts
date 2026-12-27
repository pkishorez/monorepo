import { FOR_APPS } from './schema.ts';
import type { ConnectNumbers, Contracts } from './schema.ts';

export const nextNumbers = (
  production: ConnectNumbers,
  contracts: Contracts,
): ConnectNumbers => {
  const [latest] = production;
  const revisionOf = (name: (typeof FOR_APPS)[number]) => {
    const newest = contracts[name]?.revisions[0];
    if (newest === undefined)
      throw new Error(`${name} is gone, and Apps are built with it`);
    return newest.revision;
  };
  const now = {
    [FOR_APPS[0]]: revisionOf(FOR_APPS[0]),
    [FOR_APPS[1]]: revisionOf(FOR_APPS[1]),
  };
  const isSame =
    latest !== undefined &&
    FOR_APPS.every((name) => latest[name] === now[name]);
  return isSame
    ? production
    : [{ connect: (latest?.connect ?? 0) + 1, ...now }, ...production];
};
