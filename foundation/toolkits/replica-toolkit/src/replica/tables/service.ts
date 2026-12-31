import { Clock, Effect, FiberSet, Scope } from 'effect';
import { ReplicaStorage } from '../../contract/index.js';
import type { ReplicaStorageError } from '../../contract/index.js';
import type { Access, TableSpec } from './definition.js';
import {
  directoryOf,
  isUnder,
  keysOfPath,
  prefixOf,
  tablePathOf,
} from './directory.js';
import type { Owner } from './directory.js';
import { leaseOf } from './reads.js';
import { fits, makeSources } from './source/index.js';
import type {
  Keys,
  Selector,
  Source,
  SourceInfo,
  Sources,
} from './source/index.js';
import { Where, makeTable } from './table/index.js';
import type { Fork, LiveTable, TableHost } from './table/index.js';
import { overlayIn } from './unsent.js';

export interface Service {
  readonly spec: TableSpec;
  readonly access: Access;
  readonly tableOf: (keys: Keys) => LiveTable;
  readonly at: (
    keys: Keys,
    single: string | null,
    cachedOnly: boolean,
  ) => Source<any>;
  readonly group: (selector: Selector, cachedOnly: boolean) => Source<any>;
}

export type Info = SourceInfo<LiveTable, Service>;

interface Document {
  readonly visibilityState: string;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

const documentOf = () =>
  (globalThis as { readonly document?: Document }).document;

const watchFocus = (
  spec: TableSpec,
  tables: () => Iterable<LiveTable>,
  fork: Fork,
) => {
  const visible = () => {
    if (documentOf()?.visibilityState !== 'visible') return;
    for (const table of tables())
      for (const effect of spec.focus(table)) fork(effect);
  };
  documentOf()?.addEventListener('visibilitychange', visible);
  return () => documentOf()?.removeEventListener('visibilitychange', visible);
};

export const makeService = (spec: TableSpec, access: Access) =>
  Effect.gen(function* () {
    const storage = yield* ReplicaStorage;
    const context = yield* Effect.context<any>();
    const clock = yield* Clock.Clock;
    const run = yield* FiberSet.makeRuntime<any>();
    const runPromise = yield* FiberSet.makeRuntimePromise<any>();
    const fork: Fork = (effect) => run(effect);
    const directory = directoryOf(storage);
    const overlay = overlayIn(storage);
    const kept = spec.keep(storage);
    const pathOf = (keys: Keys) => tablePathOf(spec.names, keys, spec.name);
    const owner: Owner = {
      definition: spec,
      stored: kept.persist,
      added: (table) => sources.added(table),
      idle: (table) => sources.idle(table),
      evicted: (table) => sources.evicted(table),
    };
    const known = () => directory.owned(owner);

    const host = (home: Scope.Scope, idle: () => void): TableHost => {
      const run = Effect.runSyncWith(context)(
        Scope.provide(FiberSet.makeRuntime<any>(), home),
      );
      return {
        config: spec,
        kept,
        scope: home,
        fork: (effect) => run(effect),
        now: () => clock.currentTimeMillisUnsafe(),
        changed: directory.changed,
        opened: directory.relisted,
        idle,
      };
    };

    const tableOf = (keys: Keys): LiveTable => {
      const picked = Object.fromEntries(
        spec.names.map((name) => [name, keys[name] ?? '']),
      );
      return directory.open(owner, pathOf(picked), (home) => {
        const table = overlay.over(
          makeTable(
            host(home, () => directory.idle(table)),
            pathOf(picked),
            picked,
          ),
        );
        return table;
      });
    };

    const tablesOf = (selector: Selector) =>
      Effect.gen(function* () {
        const under = prefixOf(spec.names, selector);
        const stored = yield* kept.list(under);
        const paths = new Set([
          ...stored,
          ...known()
            .map((table) => table.path)
            .filter((path) => isUnder(path, under)),
        ]);
        const found: Array<LiveTable> = [];
        for (const path of paths) {
          const keys = keysOfPath(spec.names, spec.name, path);
          if (keys !== null && fits(selector, keys)) found.push(tableOf(keys));
        }
        return found;
      }) as Effect.Effect<ReadonlyArray<LiveTable>, ReplicaStorageError>;

    const sources: Sources<LiveTable> = makeSources<LiveTable, Service>({
      service: () => service,
      name: spec.name,
      names: spec.names,
      rowId: (row) => spec.rows.id(row),
      decorate: spec.decorate,
      pathOf,
      tableOf,
      tablesOf,
      known,
      load: (info, subset) =>
        leaseOf([{ info, where: Where.fromExpression(subset.where as never) }]),
      fork: (effect) => void fork(effect),
      runPromise: (effect) => runPromise(effect),
    });

    const service: Service = {
      spec,
      access,
      tableOf,
      at: sources.at,
      group: sources.group,
    };

    const unwatch = watchFocus(spec, known, fork);
    directory.join(owner);

    yield* Effect.addFinalizer(() =>
      Effect.gen(function* () {
        unwatch();
        yield* directory.leave(owner);
        yield* sources.close;
      }),
    );

    return service;
  });
