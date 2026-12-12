import {
  createCollection,
  type Collection,
  type SyncConfig,
} from '@tanstack/db';
import {
  Context,
  Effect,
  Fiber,
  Layer,
  Result,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Broadcaster, type Entity } from '../../../../core/index.js';
import {
  ReplicaError,
  type AnyReplica,
  type CollectionOptions,
  type CollectionsOptions,
  type Strategy,
  type Wire,
} from '../../../shared/define/index.js';
import type { Opened, StoreShape } from '../../../shared/store/index.js';
import {
  CursorRow,
  OnOutdated,
  retryLostRace,
  syncScope,
  type Cursor,
} from './sync/index.js';
import { indexOf, tableOf } from './table.js';
import { scopeOf, WHOLE, windowsOf, type WindowValue } from './windows.js';

type Sync = Parameters<SyncConfig<object, string>['sync']>[0];
type AnyCollection = Collection<any, string>;

export interface ScopeState {
  readonly collection: string;
  readonly scope: string;
  readonly syncs: boolean;
  readonly openedAt: number;
  readonly cursor: Cursor | null;
  readonly elsewhere: boolean;
  readonly unread: string | null;
  readonly gate: boolean;
}

export interface Instance {
  readonly name: string;
  readonly collections: Readonly<Record<string, AnyCollection>>;
  readonly scope: (id: string) => ScopeState | undefined;
  readonly listen: (changed: () => void) => () => void;
  readonly onClose: (closed: () => void) => () => void;
  readonly hold: () => () => void;
  readonly fits: (entity: Wire) => 0 | 1 | 2;
  readonly keep: (
    entities: ReadonlyArray<Wire>,
  ) => Effect.Effect<void, ReplicaError>;
  readonly close: () => Promise<void>;
}

const owners = new WeakMap<object, Instance>();
export const instanceOf = (made: object) => owners.get(made);

export interface Load {
  readonly instance: Instance;
  readonly id: string;
}

let capturing: ((load: Load) => void) | null = null;

export const captureLoads = <A>(make: () => A) => {
  const loads: Load[] = [];
  const outer = capturing;
  capturing = (load) => loads.push(load);
  try {
    return { made: make(), loads };
  } finally {
    capturing = outer;
  }
};

const PAGE = 500;

const LONGEST = 2 ** 31 - 1;

export const later = (millis: number, run: () => void) =>
  Number.isFinite(millis) && millis <= LONGEST
    ? setTimeout(run, Math.max(0, millis))
    : null;

interface Entry {
  state: Omit<ScopeState, 'gate'>;
  loads: number;
  ready: true | Promise<void>;
  evict: ReturnType<typeof setTimeout> | null;
  fiber: Fiber.Fiber<unknown, unknown> | null;
  cursorU: string;
}

let made = 0;

export const openInstance = (options: {
  readonly replica: AnyReplica;
  readonly keyText: string;
  readonly store: StoreShape;
  readonly context: Context.Context<any>;
  readonly forget: () => void;
}): { readonly instance: Instance; readonly collections: object } => {
  const { replica, keyText } = options;
  const name = replica.instanceName(replica.keyOf(keyText));
  const key = replica.keyOf(keyText);
  const defs = replica.options.collections as CollectionsOptions;
  const { table, entities, cursors, collectionOf } = tableOf(replica);
  const opened: Opened = options.store.open(name, table);
  const tableContext = Effect.runSync(Effect.scoped(Layer.build(opened.table)));
  const context = Context.merge(options.context, tableContext).pipe(
    Context.add(Broadcaster, opened.channel.broadcaster),
  );
  const fibers = new Set<Fiber.Fiber<unknown, unknown>>();
  const fork = <A, E>(effect: Effect.Effect<A, E, any>) => {
    const fiber = Effect.runForkWith(context)(effect);
    fibers.add(fiber);
    fiber.addObserver(() => fibers.delete(fiber));
    return fiber;
  };
  const run = <A, E>(effect: Effect.Effect<A, E, any>) =>
    Effect.runPromiseWith(context)(effect);
  const warn = (what: string) => (cause: unknown) =>
    Effect.runFork(
      Effect.logWarning(
        `[@kestack/std-toolkit/replica] ${name}: ${what}`,
        cause,
      ),
    );

  const syncs = new Map<string, Sync>();
  const shown = new Map<
    string,
    Map<string, { readonly u: string; readonly window: unknown }>
  >();
  const tombstones = new Map<
    string,
    Map<string, { readonly u: string; readonly window: unknown }>
  >();
  const scopes = new Map<string, Entry>();
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const changed of listeners) changed();
  };
  const closers = new Set<() => void>();
  let closed = false;
  const isClosed = () =>
    new ReplicaError({ message: `${name} is closed: it keeps nothing more` });

  const gate = Effect.runSync(
    SubscriptionRef.make(replica.options.gate === undefined),
  );
  let gateOpen = replica.options.gate === undefined;

  const holds = (collection: string, window: unknown) => {
    if (scopes.has(`${collection}/${WHOLE}`)) return true;
    const by = defs[collection]?.by;
    return (
      by !== undefined &&
      (typeof window === 'string' || typeof window === 'number') &&
      scopes.has(`${collection}/${scopeOf(by, window)}`)
    );
  };

  const show = (collection: string, given: ReadonlyArray<Entity<any>>) => {
    const sync = syncs.get(collection);
    const rows = shown.get(collection);
    const gone = tombstones.get(collection);
    const def = defs[collection];
    if (!sync || !rows || !gone || !def) return true;
    const { idField } = def.schema;
    let began = false;
    const begin = () => {
      if (!began) sync.begin();
      began = true;
    };
    for (const { value, meta } of given) {
      const row = value as Record<string, unknown>;
      const id = String(row[idField]);
      const window = def.by === undefined ? undefined : row[def.by];
      const held = holds(collection, window);
      const known = rows.get(id);
      if (meta._d || !held) {
        const tombstone = gone.get(id);
        if (meta._d && held && (!tombstone || meta._u > tombstone.u))
          gone.set(id, { u: meta._u, window });
        if (known && meta._u >= known.u) {
          begin();
          sync.write({ type: 'delete', key: id });
          rows.delete(id);
        }
        continue;
      }
      if (known && meta._u <= known.u) continue;
      const tombstone = gone.get(id);
      if (tombstone && meta._u <= tombstone.u) continue;
      gone.delete(id);
      begin();
      sync.write({
        type: known ? 'update' : 'insert',
        value: { ...row, _meta: meta },
      });
      rows.set(id, { u: meta._u, window });
    }
    return began ? sync.commit() : true;
  };

  const hide = (collection: string, ids: ReadonlyArray<string>) => {
    const sync = syncs.get(collection);
    const rows = shown.get(collection);
    if (!sync || !rows || ids.length === 0) return;
    sync.begin();
    for (const id of ids) {
      sync.write({ type: 'delete', key: id });
      rows.delete(id);
    }
    sync.commit();
  };

  const hear = (heard: ReadonlyArray<Entity<any>>) => {
    if (closed) return;
    const byCollection = new Map<string, Entity<any>[]>();
    let cursorsChanged = false;
    for (const entity of heard) {
      if (entity.meta._e === CursorRow.name) {
        const cursor = entity.value as Cursor;
        const entry = scopes.get(`${cursor.collection}/${cursor.scope}`);
        if (entry && entity.meta._u > entry.cursorU) {
          entry.cursorU = entity.meta._u;
          entry.state = { ...entry.state, cursor };
          cursorsChanged = true;
        }
        continue;
      }
      const collection = collectionOf.get(entity.meta._e);
      if (collection === undefined || defs[collection] === undefined) continue;
      const list = byCollection.get(collection) ?? [];
      list.push(entity);
      byCollection.set(collection, list);
    }
    for (const [collection, list] of byCollection) show(collection, list);
    if (cursorsChanged) notify();
  };
  const unlisten = opened.channel.listen(hear);

  const readScope = (collection: string, window: WindowValue | null) =>
    Effect.gen(function* () {
      const def = defs[collection]!;
      const entity = entities[collection]!;
      const [pattern, pk] =
        window === null || def.by === undefined
          ? ['primary', {}]
          : [indexOf(def.by), { [def.by]: window }];
      const read: Entity<any>[] = [];
      let after: Entity<any> | undefined;
      while (true) {
        const page = yield* entity.query(
          pattern,
          { pk, '>=': null },
          after === undefined ? { limit: PAGE } : { limit: PAGE, after },
        );
        read.push(...page.items);
        after = page.items.at(-1);
        if (!page.hasMore || after === undefined) return read;
      }
    });

  const readCursor = (entry: Entry) =>
    Effect.gen(function* () {
      if (!entry.state.syncs) return;
      const row = yield* cursors.get({
        collection: entry.state.collection,
        scope: entry.state.scope,
      });
      if (row !== null && row.meta._u > entry.cursorU) {
        entry.cursorU = row.meta._u;
        entry.state = { ...entry.state, cursor: row.value as Cursor };
      }
    });

  const load = (collection: string, window: WindowValue | null, entry: Entry) =>
    Effect.gen(function* () {
      const rows = shown.get(collection)!;
      const before = [...rows].filter(
        ([, row]) => window === null || row.window === window,
      );
      const read = yield* Effect.tap(
        readScope(collection, window),
        readCursor(entry),
      ).pipe(
        Effect.mapError(
          (cause) =>
            new ReplicaError({
              message: `${name} could not read ${collection}/${entry.state.scope} from the Store`,
              cause,
            }),
        ),
      );
      if (closed) return;
      const receipt = show(collection, read);
      const { idField } = defs[collection]!.schema;
      const returned = new Set(
        read.map(({ value }) =>
          String((value as Record<string, unknown>)[idField]),
        ),
      );
      hide(
        collection,
        before.flatMap(([id, row]) =>
          returned.has(id) || rows.get(id)?.u !== row.u ? [] : [id],
        ),
      );
      entry.state = { ...entry.state, unread: null };
      notify();
      if (receipt !== true) yield* Effect.promise(() => receipt);
    });

  const strategyOf = (
    def: CollectionOptions,
    window: WindowValue | null,
  ): Strategy<unknown, any, any> | undefined => {
    if (def.sync === undefined) return undefined;
    if (def.by === undefined) return def.sync as Strategy<unknown>;
    return window === null
      ? undefined
      : (def.sync as (value: unknown) => Strategy<unknown>)(window);
  };

  const startSync = (
    collection: string,
    window: WindowValue | null,
    entry: Entry,
  ) => {
    const def = defs[collection]!;
    const strategy = strategyOf(def, window);
    if (strategy === undefined) return;
    entry.fiber = fork(
      syncScope({
        collection,
        scope: entry.state.scope,
        strategy,
        key,
        schema: def.schema,
        entity: entities[collection]!,
        cursors: cursors as never,
        transact: (ops) => table.transact(ops as never),
        gate: SubscriptionRef.changes(gate),
        lock: (effect, waiting) =>
          opened.lock(`${collection}/${entry.state.scope}`, effect, waiting),
        elsewhere: (fetching) => {
          if (entry.state.elsewhere === fetching) return;
          entry.state = { ...entry.state, elsewhere: fetching };
          notify();
        },
      }),
    );
  };

  const startLoad = (
    collection: string,
    window: WindowValue | null,
    entry: Entry,
  ) => {
    const id = `${collection}/${entry.state.scope}`;
    const ready: Promise<void> = run(load(collection, window, entry)).then(
      () => {
        if (entry.ready === ready) entry.ready = true;
      },
      (cause: unknown) => {
        warn(`could not read ${id} from the Store`)(cause);
        if (entry.ready === ready) entry.ready = true;
        if (closed) return;
        entry.state = {
          ...entry.state,
          unread:
            cause instanceof ReplicaError
              ? cause.message
              : `${name} could not read ${id} from the Store`,
        };
        notify();
      },
    );
    entry.ready = ready;
  };

  const open = (collection: string, window: WindowValue | null) => {
    const def = defs[collection]!;
    const scope = scopeOf(def.by, window);
    const id = `${collection}/${scope}`;
    if (closed) return { id, ready: Promise.reject(isClosed()) };
    const found = scopes.get(id);
    if (found) {
      found.loads += 1;
      if (found.evict) clearTimeout(found.evict);
      found.evict = null;
      if (found.state.unread !== null && found.ready === true)
        startLoad(collection, window, found);
      return { id, ready: found.ready };
    }
    const entry: Entry = {
      state: {
        collection,
        scope,
        syncs: strategyOf(def, window) !== undefined,
        openedAt: Date.now(),
        cursor: null,
        elsewhere: false,
        unread: null,
      },
      loads: 1,
      ready: true,
      evict: null,
      fiber: null,
      cursorU: '',
    };
    scopes.set(id, entry);
    startLoad(collection, window, entry);
    startSync(collection, window, entry);
    return { id, ready: entry.ready };
  };

  const evict = (id: string) => {
    const entry = scopes.get(id);
    if (!entry || entry.loads > 0 || closed) return;
    scopes.delete(id);
    if (entry.fiber) fork(Fiber.interrupt(entry.fiber));
    const { collection } = entry.state;
    const rows = shown.get(collection);
    if (rows)
      hide(
        collection,
        [...rows].flatMap(([key, row]) =>
          holds(collection, row.window) ? [] : [key],
        ),
      );
    const gone = tombstones.get(collection);
    if (gone)
      for (const [key, tombstone] of gone)
        if (!holds(collection, tombstone.window)) gone.delete(key);
    notify();
  };

  const scopesOf = (
    collection: string,
    options: Parameters<typeof windowsOf>[0],
  ) => {
    const windows = windowsOf(options, defs[collection]?.by);
    return windows === null ? [null] : windows;
  };

  const collections: Record<string, AnyCollection> = {};
  for (const [collection, def] of Object.entries(defs)) {
    shown.set(collection, new Map());
    tombstones.set(collection, new Map());
    collections[collection] = createCollection<object, string>({
      id: `${opened.database}/${collection}#${++made}`,
      getKey: (row) =>
        String((row as Record<string, unknown>)[def.schema.idField]),
      gcTime: 0,
      startSync: true,
      syncMode: 'on-demand',
      sync: {
        rowUpdateMode: 'full',
        sync: (sync) => {
          syncs.set(collection, sync);
          sync.markReady();
          return {
            loadSubset: (subset) => {
              const waits = scopesOf(collection, subset).map((window) =>
                open(collection, window),
              );
              for (const { id } of waits) capturing?.({ instance, id });
              const pending = waits.flatMap(({ ready }) =>
                ready === true ? [] : [ready],
              );
              return pending.length === 0
                ? true
                : Promise.all(pending).then(() => undefined);
            },
            unloadSubset: (subset) => {
              try {
                for (const window of scopesOf(collection, subset)) {
                  const id = `${collection}/${scopeOf(def.by, window)}`;
                  const entry = scopes.get(id);
                  if (!entry || entry.loads === 0) continue;
                  entry.loads -= 1;
                  if (entry.loads === 0)
                    entry.evict = later(replica.gcTime, () => evict(id));
                }
              } catch (cause) {
                warn('could not let go of a scope')(cause);
              }
            },
          };
        },
      },
    }) as AnyCollection;
  }

  let holding = 0;
  let idle: ReturnType<typeof setTimeout> | null = null;
  const readers = () =>
    Object.values(collections).reduce(
      (count, collection) => count + collection.subscriberCount,
      holding,
    );
  const checkIdle = () => {
    if (closed) return;
    if (readers() > 0) {
      if (idle) clearTimeout(idle);
      idle = null;
    } else if (idle === null)
      idle = later(replica.gcTime, () => {
        idle = null;
        if (readers() === 0) void close();
      });
  };
  const stopWatching = Object.values(collections).map((collection) =>
    collection.on('subscribers:change', checkIdle),
  );

  const refresh = () => {
    for (const [id, entry] of scopes) {
      const { collection } = entry.state;
      const window = id.slice(collection.length + 1);
      const value =
        window === WHOLE
          ? null
          : (JSON.parse(window.slice(window.indexOf('=') + 1)) as WindowValue);
      fork(
        load(collection, value, entry).pipe(
          Effect.catchCause((cause) =>
            Effect.logWarning(`could not read ${id} again`, cause),
          ),
        ),
      );
    }
    for (const sync of syncs.values()) sync.invalidateLoadedSubsets();
  };
  const document = (
    globalThis as {
      readonly document?: {
        readonly visibilityState: string;
        addEventListener: (type: string, listener: () => void) => void;
        removeEventListener: (type: string, listener: () => void) => void;
      };
    }
  ).document;
  const visible = () => {
    if (document?.visibilityState === 'visible') refresh();
  };
  document?.addEventListener('visibilitychange', visible);

  if (replica.options.gate)
    fork(
      Stream.runForEach(replica.options.gate({ key }), (open: boolean) =>
        SubscriptionRef.set(gate, open),
      ),
    );
  fork(
    Stream.runForEach(SubscriptionRef.changes(gate), (open) =>
      Effect.sync(() => {
        if (open === gateOpen) return;
        gateOpen = open;
        notify();
      }),
    ),
  );

  const close = async () => {
    if (closed) return;
    closed = true;
    options.forget();
    for (const closer of closers) closer();
    closers.clear();
    if (idle) clearTimeout(idle);
    for (const entry of scopes.values())
      if (entry.evict) clearTimeout(entry.evict);
    document?.removeEventListener('visibilitychange', visible);
    for (const stop of stopWatching) stop();
    unlisten();
    await Effect.runPromise(Fiber.interruptAll([...fibers]));
    await Promise.all(
      Object.values(collections).map((collection) =>
        collection.cleanup({ dependents: true }).catch(() => {}),
      ),
    );
    opened.close();
  };
  opened.onRemoved(() => void close());

  const keep = (given: ReadonlyArray<Wire>) =>
    Effect.gen(function* () {
      if (closed) return yield* isClosed();
      const newest = new Map<string, { readonly op: unknown; u: string }>();
      let outdated = 0;
      for (const entity of given) {
        const collection = collectionOf.get(entity.meta._e);
        if (collection === undefined)
          return yield* new ReplicaError({
            message: `${name} has no Collection of ${entity.meta._e}`,
          });
        const made = yield* Effect.result(entities[collection]!.tx.put(entity));
        if (Result.isFailure(made)) {
          if (!newerVersion(made.failure))
            return yield* Effect.fail(made.failure);
          outdated += 1;
          continue;
        }
        const op = made.success as { readonly target: string };
        const seen = newest.get(op.target);
        if (!seen || entity.meta._u > seen.u)
          newest.set(op.target, { op, u: entity.meta._u });
      }
      const ops = [...newest.values()].map(({ op }) => op);
      const written: Entity<any>[] = [];
      for (let at = 0; at < ops.length; at += 100) {
        if (closed) return yield* isClosed();
        const results = (yield* retryLostRace(
          table.transact(ops.slice(at, at + 100) as never),
        )) as ReadonlyArray<Entity<any> | null>;
        for (const result of results) if (result) written.push(result);
      }
      hear(written);
      if (outdated > 0) {
        yield* Effect.logWarning(
          `[@kestack/std-toolkit/replica] ${name}: left out ${outdated} Entities a Mutation answered, newer than this app knows`,
        );
        yield* Effect.flatMap(Effect.service(OnOutdated), (tell) => tell);
      }
    }).pipe(
      Effect.mapError((cause) =>
        cause instanceof ReplicaError
          ? cause
          : new ReplicaError({
              message: `${name} could not keep what the Backend answered`,
              cause,
            }),
      ),
      Effect.provideContext(context),
    );

  const instance: Instance = {
    name,
    collections,
    scope: (id) => {
      const entry = scopes.get(id);
      return entry && { ...entry.state, gate: gateOpen };
    },
    listen: (changed) => {
      listeners.add(changed);
      return () => void listeners.delete(changed);
    },
    onClose: (closing) => {
      if (closed) {
        closing();
        return () => {};
      }
      closers.add(closing);
      return () => void closers.delete(closing);
    },
    hold: () => {
      holding += 1;
      checkIdle();
      let held = true;
      return () => {
        if (!held) return;
        held = false;
        holding -= 1;
        checkIdle();
      };
    },
    fits: (entity) => {
      const collection = collectionOf.get(entity.meta._e);
      const def = collection === undefined ? undefined : defs[collection];
      if (collection === undefined || def === undefined) return 0;
      const id = (entity.value as Record<string, unknown> | null)?.[
        def.schema.idField
      ];
      return collections[collection]!.has(String(id)) ? 2 : 1;
    },
    keep,
    close,
  };
  for (const collection of Object.values(collections))
    owners.set(collection, instance);
  owners.set(collections, instance);
  checkIdle();
  return { instance, collections };
};

const newerVersion = (cause: unknown) =>
  (cause as { readonly reason?: { readonly _tag?: unknown } } | null)?.reason
    ?._tag === 'NewerVersion';
