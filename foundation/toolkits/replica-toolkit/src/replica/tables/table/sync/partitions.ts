import { Effect, Fiber } from 'effect';
import type { Stream } from 'effect';
import type {
  Broadcast,
  Lock,
  ReplicaStorageError,
} from '../../../../contract/index.js';
import { makeLeases } from './lease.js';
import type { Fork, Leases, Owned, Part } from './lease.js';
import { covers, partKeyOf } from './partition.js';
import type { PartitionDef, PartKey } from './partition.js';
import { makeRequests, requestId } from './requests.js';
import type { Message, Requests } from './requests.js';
import { runPartition } from './run.js';
import { isStale, messageOf, savedOf } from './status.js';
import type { SavedSync } from './status.js';
import type { RowCodec } from './strategies/index.js';

export interface PartitionsOptions {
  readonly name: string;
  readonly keys: Readonly<Record<string, string>>;
  readonly partitions: ReadonlyArray<PartitionDef<any, any, any>>;
  readonly rows: RowCodec<any>;
  readonly gate:
    | ((
        keys: Readonly<Record<string, string>>,
      ) => Stream.Stream<boolean, never, any>)
    | null;
  readonly gcTime: number;
  readonly staleTime: number | null;
  readonly lock: Lock | null;
  readonly broadcast: Broadcast | null;
  readonly fork: Fork;
  readonly now: () => number;
  readonly changed: () => void;
  readonly evicted: () => void;
  readonly held: (key: PartKey) => ReadonlyMap<string, object>;
  readonly read: (
    key: PartKey,
    current: () => boolean,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly meta: (key: string) => Effect.Effect<unknown, ReplicaStorageError>;
  readonly save: (
    put: ReadonlyArray<object>,
    remove: ReadonlyArray<string>,
    meta: Readonly<Record<string, unknown>>,
    missing?: { readonly key: PartKey; readonly ids: ReadonlyArray<string> },
  ) => Effect.Effect<void, ReplicaStorageError>;
}

export interface Partitions {
  readonly acquire: Leases['acquire'];
  readonly parts: () => ReadonlyArray<Part>;
  readonly covers: (id: string, row: object) => boolean;
  readonly heard: (meta: Readonly<Record<string, unknown>>) => void;
  readonly refresh: (
    key: PartKey,
  ) => Effect.Effect<Effect.Effect<void>, ReplicaStorageError>;
  readonly older: (key: PartKey) => Effect.Effect<void>;
  readonly refreshStale: Effect.Effect<void, ReplicaStorageError>;
  readonly suspend: Effect.Effect<void>;
  readonly resume: Effect.Effect<void>;
}

interface Run {
  readonly fiber: Fiber.Fiber<unknown, unknown>;
  readonly requests: Requests;
}

export const makePartitions = (options: PartitionsOptions): Partitions => {
  const runs = new Map<string, Run>();
  const metaKey = (pkey: string) => `sync:${pkey}`;
  const topicOf = (pkey: string) => `replica/${options.name}#${pkey}`;
  const defOf = (key: PartKey) =>
    key.index < 0 ? undefined : options.partitions[key.index];

  const send = (pkey: string, message: Message) =>
    options.broadcast === null
      ? Effect.void
      : options.broadcast.send(topicOf(pkey), message);

  const saved = (pkey: string) =>
    Effect.map(options.meta(metaKey(pkey)), savedOf);

  const start = (part: Owned, ready: Effect.Effect<void>) => {
    const def = defOf(part.key);
    if (def === undefined || def.sync === null) return;
    const sync = def.sync;
    const given: Record<string, unknown> = { ...options.keys };
    for (const [at, field] of (def.fields ?? []).entries())
      given[field] = part.key.values[at];
    const key = metaKey(part.pkey);
    const requests = Effect.runSync(
      makeRequests((id) => send(part.pkey, { _tag: 'Done', id })),
    );
    const run = runPartition({
      strategy: sync(given),
      rows: options.rows,
      held: () => options.held(part.key),
      gate: options.gate === null ? null : options.gate(options.keys),
      staleTime: options.staleTime,
      lock: options.lock,
      lockName: `${options.name}#${part.pkey}`,
      broadcast: options.broadcast,
      topic: topicOf(part.pkey),
      publish: part.publish,
      stale: () => isStale(part.status.get(), options.now()),
      requests,
      saved: saved(part.pkey).pipe(Effect.orElseSucceed(() => undefined)),
      save: (put, remove, state: SavedSync, gone) =>
        options.save(
          put as ReadonlyArray<object>,
          remove,
          { [key]: state },
          gone.length === 0 ? undefined : { key: part.key, ids: gone },
        ),
    });
    part.publish({ _tag: 'Started', now: options.now() });
    const fiber = options.fork(
      Effect.andThen(
        ready,
        Effect.suspend(() => run),
      ).pipe(
        Effect.catchCause((cause) =>
          Effect.sync(() =>
            part.publish({ _tag: 'Crashed', error: messageOf(cause) }),
          ),
        ),
        Effect.ensuring(requests.settleAll),
      ),
    );
    runs.set(part.pkey, { fiber, requests });
  };

  const stop = (part: Owned) =>
    Effect.suspend(() => {
      const run = runs.get(part.pkey);
      runs.delete(part.pkey);
      if (run === undefined) return Effect.void;
      return Effect.andThen(
        Fiber.interrupt(run.fiber),
        Effect.sync(() => part.publish({ _tag: 'Stopped' })),
      );
    });

  const markStale = (pkey: string) =>
    Effect.gen(function* () {
      const kept = yield* saved(pkey);
      if (kept === undefined || kept.stale) return;
      yield* options.save([], [], {
        [metaKey(pkey)]: { ...kept, stale: true },
      });
    });

  const leases = makeLeases({
    fork: options.fork,
    now: options.now,
    staleTime: options.staleTime,
    gcTime: options.gcTime,
    canSync: (key) => defOf(key)?.sync != null,
    changed: options.changed,
    demand: {
      load: (part, current) =>
        Effect.gen(function* () {
          const kept = yield* saved(part.pkey);
          yield* options.read(part.key, current);
          return kept;
        }),
      start,
      stop,
      running: (part) => runs.has(part.pkey),
      evicted: options.evicted,
    },
  });

  const partOf = (pkey: string) =>
    leases.parts().find((part) => part.pkey === pkey);

  const refresh = (key: PartKey) =>
    Effect.gen(function* () {
      const pkey = partKeyOf(key);
      const id = requestId();
      const ask: Message = { _tag: 'Ask', request: 'refresh', id };
      const run = runs.get(pkey);
      const status = partOf(pkey)?.status.get();
      if (run === undefined || status === undefined) {
        yield* markStale(pkey);
        yield* send(pkey, ask);
        return Effect.void;
      }
      const done = yield* run.requests.refresh(id, false);
      if (status.following) yield* send(pkey, ask);
      return status.paused ? Effect.void : done;
    });

  const older = (key: PartKey) =>
    Effect.gen(function* () {
      const pkey = partKeyOf(key);
      const run = runs.get(pkey);
      const status = partOf(pkey)?.status.get();
      if (run === undefined || status === undefined || !status.hasOlder) return;
      yield* run.requests.older;
      if (status.following)
        yield* send(pkey, { _tag: 'Ask', request: 'older', id: requestId() });
    });

  const refreshStale = Effect.suspend(() => {
    const now = options.now();
    const stale = leases
      .parts()
      .filter((part) => runs.has(part.pkey) && isStale(part.status.get(), now));
    return Effect.forEach(stale, (part) => refresh(part.key), {
      discard: true,
    });
  });

  const heard = (meta: Readonly<Record<string, unknown>>) => {
    for (const part of leases.parts()) {
      const key = metaKey(part.pkey);
      if (key in meta)
        part.publish({ _tag: 'Saved', saved: savedOf(meta[key]) });
    }
  };

  return {
    acquire: leases.acquire,
    parts: leases.parts,
    covers: (id, row) =>
      leases
        .parts()
        .some((part) => covers(options.partitions, part.key, id, row)),
    heard,
    refresh,
    older,
    refreshStale,
    suspend: leases.suspend,
    resume: leases.resume,
  };
};
