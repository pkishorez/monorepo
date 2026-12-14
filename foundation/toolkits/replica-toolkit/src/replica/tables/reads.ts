import { Clock, Effect } from 'effect';
import type { IR } from '@tanstack/db';
import type { Scope } from 'effect';
import { ReplicaPlanError } from '../../contract/index.js';
import type { ReplicaStorageError, SyncStatus } from '../../contract/index.js';
import type { Info } from './service.js';
import { SOURCE } from './source/index.js';
import { Where, combine } from './table/index.js';
import type { Lease, LiveTable, Part, PartKey } from './table/index.js';

export interface Leased {
  readonly status: () => SyncStatus;
  readonly listen: (tell: () => void) => () => void;
  readonly parts: ReadonlyArray<Part>;
}

export interface Wanted {
  readonly info: Info;
  readonly where: Where;
}

export interface Read {
  readonly collection: unknown;
  readonly alias: string;
  readonly where: ReadonlyArray<IR.BasicExpression>;
}

export const infoOf = (source: unknown): Info | undefined =>
  typeof source === 'object' && source !== null && SOURCE in source
    ? ((source as { readonly [SOURCE]: Info })[SOURCE] as Info)
    : undefined;

export const sourceInfo = (source: unknown): Info => {
  const info = infoOf(source);
  if (info === undefined)
    throw new TypeError(
      '[@kestack/replica-toolkit] this collection was not made by a Replica `.at` or `.group`',
    );
  return info;
};

const leased = (clock: Clock.Clock, leases: ReadonlyArray<Lease>): Leased => ({
  status: () =>
    combine(
      leases.map(({ part, syncs }) => ({ ...part.status.get(), syncs })),
      clock.currentTimeMillisUnsafe(),
    ),
  listen: (tell) => {
    const stops = leases.map(({ part }) => part.status.listen(tell));
    return () => stops.forEach((stop) => stop());
  },
  parts: leases.map(({ part }) => part),
});

const keysOf = (info: Info, where: Where) => {
  const keys = info.service.access.keys(info, where);
  return keys instanceof ReplicaPlanError
    ? Effect.fail(keys)
    : Effect.succeed(keys);
};

export const leaseOf = (
  wanted: ReadonlyArray<Wanted>,
): Effect.Effect<Leased, ReplicaPlanError | ReplicaStorageError, Scope.Scope> =>
  Effect.gen(function* () {
    const leases: Array<Lease> = [];
    for (const { info, where } of wanted) {
      const keys = yield* keysOf(info, where);
      const syncs = !info.cachedOnly && info.service.access.canSync(info);
      for (const table of yield* info.tables)
        for (const key of keys) leases.push(yield* table.lease(key, syncs));
    }
    yield* Effect.forEach(leases, (lease) => lease.loaded, { discard: true });
    return leased(yield* Clock.Clock, leases);
  });

const wantedOf = (reads: ReadonlyArray<Read>): ReadonlyArray<Wanted> =>
  reads.map((read) => ({
    info: sourceInfo(read.collection),
    where: Where.forAlias(read.where, read.alias),
  }));

const planned = (
  reads: ReadonlyArray<Read>,
  ask: (
    table: LiveTable,
    keys: ReadonlyArray<PartKey>,
  ) => Effect.Effect<unknown, ReplicaStorageError>,
) =>
  Effect.suspend(() =>
    Effect.forEach(
      wantedOf(reads).filter(({ info }) => !info.cachedOnly),
      ({ info, where }) =>
        Effect.flatMap(keysOf(info, where), (keys) =>
          Effect.flatMap(info.tables, (tables) =>
            Effect.forEach(tables, (table) => ask(table, keys), {
              discard: true,
            }),
          ),
        ),
      { discard: true },
    ),
  );

export const reads = {
  describe: (collection: unknown) => {
    const info = infoOf(collection);
    if (info === undefined) return undefined;
    return {
      name: info.service.spec.name,
      cachedOnly: info.cachedOnly,
      canSync: info.service.access.canSync(info),
    };
  },
  lease: (read: ReadonlyArray<Read>) =>
    Effect.suspend(() => leaseOf(wantedOf(read))),
  refresh: (read: ReadonlyArray<Read>) =>
    planned(read, (table, keys) => table.refresh(keys)),
  loadOlder: (read: ReadonlyArray<Read>) =>
    planned(read, (table, keys) => table.older(keys)),
};
