import { createLiveQueryCollection } from '@tanstack/db';
import type { Collection } from '@tanstack/db';
import { Effect } from 'effect';
import { ReplicaPlanError } from '../../contract/index.js';
import type { Observed } from '../../contract/index.js';
import { planOf } from './plan.js';
import type { Reads } from './plan.js';

const VIRTUAL = ['$hasPendingWrites', '$origin', '$collectionId'];

const DELETES_TOO = { includeInitialState: false };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;

const plain = (row: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(row).filter(
      ([field]) =>
        !VIRTUAL.includes(field) && (field !== '$key' || '$sync' in row),
    ),
  );

const clean = (row: unknown): unknown => {
  if (!isRecord(row)) return row;
  return Object.fromEntries(
    Object.entries(plain(row)).map(([field, value]) => [
      field,
      isRecord(value) ? plain(value) : value,
    ]),
  );
};

const cleanOnce = () => {
  const cleanCache = new WeakMap<object, unknown>();
  return (row: object): unknown => {
    if (!cleanCache.has(row)) cleanCache.set(row, clean(row));
    return cleanCache.get(row);
  };
};

const liveOf = (built: unknown) =>
  Effect.acquireRelease(
    Effect.sync(
      () =>
        createLiveQueryCollection({
          query: built as never,
          startSync: true,
          gcTime: 0,
        }) as unknown as Collection<object, string | number>,
    ),
    (collection) =>
      Effect.promise(() => collection.cleanup().catch(() => undefined)),
  );

const preload = (live: Collection<object, string | number>) =>
  Effect.tryPromise({
    try: () => live.preload(),
    catch: (cause) =>
      new ReplicaPlanError({
        message: cause instanceof Error ? cause.message : String(cause),
      }),
  });

export const openLive = (built: unknown, reads: Reads) =>
  Effect.gen(function* () {
    const { query, reads: planned } = yield* planOf(built, reads.describe);
    const leased = yield* reads.lease(planned);
    const live = yield* liveOf(built);
    yield* preload(live);
    const one = query.singleResult === true;
    const cleaned = cleanOnce();
    let rows: ReadonlyArray<unknown> | null = null;
    const changes = live.subscribeChanges(() => {
      rows = null;
    }, DELETES_TOO);
    yield* Effect.addFinalizer(() => Effect.sync(() => changes.unsubscribe()));
    const value = () => {
      rows ??= live.toArray.map((row) => cleaned(row));
      return one ? (rows[0] ?? null) : rows;
    };
    const observed: Observed<unknown> = {
      value,
      empty: () => live.size === 0,
      status: leased.status,
      listen: (tell) => {
        const stop = leased.listen(tell);
        const subscription = live.subscribeChanges(tell, DELETES_TOO);
        return () => {
          stop();
          subscription.unsubscribe();
        };
      },
    };
    return observed;
  });
