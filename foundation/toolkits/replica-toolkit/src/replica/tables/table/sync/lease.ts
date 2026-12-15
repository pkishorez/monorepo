import { Cause, Deferred, Effect, Fiber } from 'effect';
import type { Scope } from 'effect';
import { partKeyOf } from './partition.js';
import type { PartKey } from './partition.js';
import { initialStatus, messageOf, signal, transition } from './status.js';
import type { PartStatus, SavedSync, Signal, StatusEvent } from './status.js';

export type Fork = <A, E>(
  effect: Effect.Effect<A, E, any>,
) => Fiber.Fiber<A, E>;

export interface Watch<A> {
  readonly get: () => A;
  readonly listen: (heard: (value: A) => void) => () => void;
}

export interface Part {
  readonly key: PartKey;
  readonly pkey: string;
  readonly status: Watch<PartStatus>;
  readonly readers: () => number;
  readonly syncReaders: () => number;
}

export interface Owned extends Part {
  readonly publish: (event: StatusEvent) => void;
}

export interface Lease {
  readonly part: Part;
  readonly syncs: boolean;
  readonly loaded: Effect.Effect<void>;
}

export interface Demand {
  readonly load: (
    part: Owned,
    current: () => boolean,
  ) => Effect.Effect<SavedSync | undefined, unknown>;
  readonly start: (part: Owned, ready: Effect.Effect<void>) => void;
  readonly stop: (part: Owned) => Effect.Effect<void>;
  readonly running: (part: Part) => boolean;
  readonly evicted: () => void;
}

export interface LeaseOptions {
  readonly fork: Fork;
  readonly now: () => number;
  readonly staleTime: number | null;
  readonly gcTime: number;
  readonly canSync: (key: PartKey) => boolean;
  readonly changed: () => void;
  readonly demand: Demand;
}

export interface Leases {
  readonly acquire: (
    key: PartKey,
    syncs: boolean,
  ) => Effect.Effect<Lease, never, Scope.Scope>;
  readonly parts: () => ReadonlyArray<Owned>;
  readonly suspend: Effect.Effect<void>;
  readonly resume: Effect.Effect<void>;
}

interface Entry {
  readonly part: Owned;
  readonly status: Signal<PartStatus>;
  loaded: Deferred.Deferred<void>;
  readers: number;
  syncReaders: number;
  gc: Fiber.Fiber<unknown, unknown> | null;
}

export const makeLeases = (options: LeaseOptions): Leases => {
  const { demand } = options;
  const entries = new Map<string, Entry>();
  const waiting = new Set<Entry>();

  const entryOf = (key: PartKey, pkey: string): Entry => {
    const status = signal(initialStatus(options.now(), options.staleTime));
    status.listen(() => options.changed());
    const entry: Entry = {
      part: {
        key,
        pkey,
        status,
        publish: (event) =>
          status.update((current) => transition(current, event)),
        readers: () => entry.readers,
        syncReaders: () => entry.syncReaders,
      },
      status,
      loaded: Deferred.makeUnsafe<void>(),
      readers: 0,
      syncReaders: 0,
      gc: null,
    };
    return entry;
  };

  const load = (entry: Entry) => {
    const loaded = entry.loaded;
    const current = () =>
      entries.get(entry.part.pkey) === entry && entry.loaded === loaded;
    const publish = (event: StatusEvent) =>
      Effect.sync(() => {
        if (current()) entry.part.publish(event);
      });
    return demand.load(entry.part, current).pipe(
      Effect.flatMap((saved) =>
        publish({
          _tag: 'Loaded',
          saved,
          running: demand.running(entry.part),
          now: options.now(),
        }),
      ),
      Effect.catchCause((cause) =>
        publish({
          _tag: 'LoadFailed',
          error: messageOf(Cause.squash(cause)),
        }),
      ),
      Effect.ensuring(
        Effect.sync(() => {
          Deferred.doneUnsafe(loaded, Effect.void);
          options.changed();
        }),
      ),
    );
  };

  const start = (entry: Entry) =>
    demand.start(entry.part, Deferred.await(entry.loaded));

  const evict = (entry: Entry) =>
    Effect.sync(() => {
      if (entries.get(entry.part.pkey) !== entry || entry.readers > 0) return;
      entries.delete(entry.part.pkey);
      demand.evicted();
      options.changed();
    });

  const release = (entry: Entry, syncs: boolean) =>
    Effect.gen(function* () {
      if (entries.get(entry.part.pkey) !== entry) return;
      entry.readers -= 1;
      if (syncs) entry.syncReaders -= 1;
      if (entry.syncReaders === 0 && demand.running(entry.part))
        yield* demand.stop(entry.part);
      if (entry.readers > 0) return;
      waiting.delete(entry);
      entry.part.publish({ _tag: 'Released' });
      entry.gc = options.fork(
        Effect.andThen(Effect.sleep(options.gcTime), evict(entry)),
      );
    });

  const hold = (key: PartKey, syncs: boolean) =>
    Effect.suspend(() => {
      const pkey = partKeyOf(key);
      const found = entries.get(pkey);
      const entry = found ?? entryOf(key, pkey);
      if (found === undefined) entries.set(pkey, entry);
      entry.readers += 1;
      if (syncs) entry.syncReaders += 1;
      const gc = entry.gc;
      entry.gc = null;
      if (found === undefined) options.fork(load(entry));
      else entry.part.publish({ _tag: 'Held' });
      if (syncs && !demand.running(entry.part)) start(entry);
      options.changed();
      return Effect.as(gc === null ? Effect.void : Fiber.interrupt(gc), entry);
    });

  const acquire = (key: PartKey, syncs: boolean) => {
    const wants = syncs && options.canSync(key);
    return Effect.map(
      Effect.acquireRelease(hold(key, wants), (entry) => release(entry, wants)),
      (entry): Lease => ({
        part: entry.part,
        syncs: wants,
        loaded: Effect.suspend(() => Deferred.await(entry.loaded)),
      }),
    );
  };

  const suspend = Effect.gen(function* () {
    for (const entry of Array.from(entries.values())) {
      if (entry.gc !== null) yield* Fiber.interrupt(entry.gc);
      entry.gc = null;
      if (demand.running(entry.part)) yield* demand.stop(entry.part);
      Deferred.doneUnsafe(entry.loaded, Effect.void);
      if (entry.readers === 0) {
        entries.delete(entry.part.pkey);
        waiting.delete(entry);
        continue;
      }
      entry.loaded = Deferred.makeUnsafe<void>();
      entry.part.publish({ _tag: 'Reset', now: options.now() });
      waiting.add(entry);
    }
  });

  const resume = Effect.sync(() => {
    const kept = [...waiting];
    waiting.clear();
    for (const entry of kept) {
      if (entries.get(entry.part.pkey) !== entry) continue;
      if (entry.syncReaders > 0 && !demand.running(entry.part)) start(entry);
      entry.part.publish({
        _tag: 'Loaded',
        saved: undefined,
        running: demand.running(entry.part),
        now: options.now(),
      });
      Deferred.doneUnsafe(entry.loaded, Effect.void);
    }
    options.changed();
  });

  return {
    acquire,
    parts: () => Array.from(entries.values(), (entry) => entry.part),
    suspend,
    resume,
  };
};
