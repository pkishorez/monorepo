import { createLiveQueryCollection, eq } from '@tanstack/db';
import { Effect, Layer, Queue, Schema, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import type { Scope } from 'effect';
import { ReplicaStorage } from '../../../contract/index.js';
import type {
  ReplicaPlanError,
  ReplicaStorageError,
  SyncStatus,
  Table,
} from '../../../contract/index.js';
import { Replica } from '../../../index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { leaseOf, sourceInfo } from '../reads.js';
import type { Leased } from '../reads.js';
import { Where } from '../table/index.js';
import type { LiveTable, PartKey } from '../table/index.js';
import { writes } from '../writes.js';

export const Task = Schema.Struct({
  id: Schema.String,
  projectId: Schema.String,
  assigneeId: Schema.String,
  title: Schema.String,
  updatedAt: Schema.Number,
});
export type Task = typeof Task.Type;

export const RootGroup = Replica.root();
export const AccountGroup = RootGroup.child('account');
export const ComputerGroup = AccountGroup.child('computer');

export const tick = Effect.promise(
  () => new Promise<void>((resolve) => setTimeout(resolve, 1)),
);

export const eventually = (check: () => void, tries = 200) =>
  Effect.gen(function* () {
    let last: unknown;
    for (let at = 0; at < tries; at++) {
      try {
        check();
        return;
      } catch (error) {
        last = error;
      }
      yield* tick;
    }
    throw last;
  });

export const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect) as Effect.Effect<A>);

export const timed = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(
      Effect.provide(TestClock.layer()),
    ) as Effect.Effect<A>,
  );

export const memory = () => ReplicaMemory.layer();

export const storageWith = (
  base: Layer.Layer<ReplicaStorage>,
  table: (found: Table) => Partial<Table>,
): Layer.Layer<ReplicaStorage> =>
  Layer.effect(
    ReplicaStorage,
    Effect.map(ReplicaStorage, (store) => ({
      ...store,
      open: (spec) =>
        Effect.map(store.open(spec), (found) => ({
          ...found,
          ...table(found),
        })),
    })),
  ).pipe(Layer.provide(base));

export const buildIn = <A, E>(layer: Layer.Layer<A, E>) =>
  Layer.build(layer) as Effect.Effect<any, never, Scope.Scope>;

export const live = <T extends object>(
  source: any,
  where?: (row: any) => any,
) =>
  Effect.acquireRelease(
    Effect.promise(async () => {
      const query = createLiveQueryCollection({
        query: (q: any) => {
          const from = q.from({ row: source });
          return where === undefined
            ? from
            : from.where(({ row }: any) => where(row));
        },
        startSync: true,
        gcTime: 0,
      });
      await query.preload();
      return query as unknown as { readonly toArray: ReadonlyArray<T> } & {
        cleanup: () => Promise<void>;
      };
    }),
    (query) => Effect.promise(() => query.cleanup()),
  );

export interface Mounted {
  readonly listen: Leased['listen'];
  readonly parts: Leased['parts'];
  readonly current: () => SyncStatus;
  readonly status: Stream.Stream<SyncStatus>;
  readonly refresh: Effect.Effect<void>;
  readonly loadOlder: Effect.Effect<void>;
}

const statusOf = (leased: Leased) =>
  Stream.callback<SyncStatus>(
    (queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const tell = () => void Queue.offerUnsafe(queue, leased.status());
          tell();
          return leased.listen(tell);
        }),
        (stop) => Effect.sync(stop),
      ),
    { bufferSize: 1, strategy: 'sliding' },
  );

export const mount = (
  source: unknown,
  where: Where = Where.all,
): Effect.Effect<
  Mounted,
  ReplicaPlanError | ReplicaStorageError,
  Scope.Scope
> =>
  Effect.gen(function* () {
    const info = sourceInfo(source);
    const leased = yield* leaseOf([{ info, where }]);
    const keys = info.service.access.keys(
      info,
      where,
    ) as ReadonlyArray<PartKey>;
    const ask = (
      each: (table: LiveTable) => Effect.Effect<unknown, ReplicaStorageError>,
    ): Effect.Effect<void> =>
      Effect.flatMap(info.tables, (tables) =>
        Effect.forEach(tables, each, { discard: true }),
      ).pipe(Effect.orDie);
    return {
      listen: leased.listen,
      parts: leased.parts,
      current: leased.status,
      status: statusOf(leased),
      refresh: ask((table) => table.refresh(keys)),
      loadOlder: ask((table) => table.older(keys)),
    };
  });

export const writer = (source: unknown): any => writes.at(source).writes;

export const confirm = (source: unknown) => writes.at(source).confirms;

export const refreshed = (source: unknown) => writes.at(source).refreshed;

export { eq, sourceInfo };
