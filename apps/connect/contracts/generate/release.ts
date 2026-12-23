import type { Contracts, LiveContracts } from './schema.ts';

export const released = (contracts: Contracts, now: string): LiveContracts =>
  Object.fromEntries(
    Object.entries(contracts).map(([name, { address, versions, calls }]) => [
      name,
      {
        address,
        versions: versions.map((version) => ({
          ...version,
          date: version.date ?? now,
        })),
        calls,
      },
    ]),
  );
