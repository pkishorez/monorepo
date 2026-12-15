import { Effect } from 'effect';
import type { Collection, LoadSubsetOptions } from '@tanstack/db';
import type { Scope } from 'effect';
import type { ReplicaStorageError } from '../../../contract/index.js';
import { canonical, fits, groupKeyOf, keysOfRow } from './select.js';
import type { Keys, Selector } from './select.js';
import { makeView } from './view.js';
import type { RowChange, View } from './view.js';

export const SOURCE: unique symbol = Symbol.for(
  '@kestack/replica-toolkit/source',
) as never;

export interface Watched {
  readonly path: string;
  readonly keys: Keys;
  readonly watch: (
    listener: (changes: ReadonlyArray<RowChange>) => void,
  ) => () => void;
  readonly busy: () => boolean;
}

export interface SourceInfo<T = any, S = any> {
  readonly id: string;
  readonly service: S;
  readonly kind: 'at' | 'group';
  readonly cachedOnly: boolean;
  readonly keys: Keys;
  readonly selector: Selector;
  readonly single: string | null;
  readonly view: View;
  readonly tables: Effect.Effect<ReadonlyArray<T>, ReplicaStorageError>;
}

export type Source<Row extends object> = Collection<Row, string> & {
  readonly cachedOnly: () => Source<Row>;
  readonly [SOURCE]: SourceInfo;
};

export interface SourcesOptions<T extends Watched, S> {
  readonly service: () => S;
  readonly name: string;
  readonly names: ReadonlyArray<string>;
  readonly rowId: (row: object) => string;
  readonly decorate: (row: object, id: string, keys: Keys) => object;
  readonly pathOf: (keys: Keys) => string;
  readonly tableOf: (keys: Keys) => T;
  readonly tablesOf: (
    selector: Selector,
  ) => Effect.Effect<ReadonlyArray<T>, ReplicaStorageError>;
  readonly known: () => ReadonlyArray<T>;
  readonly load: (
    info: SourceInfo<T, S>,
    subset: LoadSubsetOptions,
  ) => Effect.Effect<unknown, unknown, Scope.Scope>;
  readonly fork: (effect: Effect.Effect<void>) => void;
  readonly runPromise: (effect: Effect.Effect<void, unknown>) => Promise<void>;
}

export interface Sources<T> {
  readonly at: (
    keys: Keys,
    single: string | null,
    cachedOnly: boolean,
  ) => Source<any>;
  readonly group: (selector: Selector, cachedOnly: boolean) => Source<any>;
  readonly added: (table: T) => void;
  readonly idle: (table: T) => void;
  readonly evicted: (table: T) => void;
  readonly close: Effect.Effect<void>;
}

interface Entry<T> {
  readonly source: Source<any>;
  readonly info: SourceInfo<T>;
  readonly attached: Map<T, () => void>;
  readonly wants: (table: T) => boolean;
}

interface Shape<T> {
  readonly info: Omit<SourceInfo<T>, 'id' | 'view' | 'service'>;
  readonly getKey: (row: object) => string;
  readonly accepts: (id: string) => boolean;
  readonly keyOf: (path: string, id: string) => string;
  readonly targets: () => ReadonlyArray<T>;
  readonly wants: (table: T) => boolean;
}

export const makeSources = <T extends Watched, S>(
  options: SourcesOptions<T, S>,
): Sources<T> => {
  const entries = new Map<string, Entry<T>>();
  const live = new Set<Entry<T>>();
  const views = new Set<View>();

  const watch = (entry: Entry<T>, table: T) => {
    if (entry.attached.has(table)) return;
    entry.attached.set(
      table,
      table.watch((changes) => entry.info.view.push(table, changes)),
    );
  };

  const unwatch = (entry: Entry<T>) => {
    for (const stop of entry.attached.values()) stop();
    entry.attached.clear();
  };

  const sourceOf = (id: string, shape: Shape<T>, cached: () => Source<any>) => {
    const found = entries.get(id);
    if (found !== undefined) return found.source;
    let entry: Entry<T> | null = null;
    const attach = () => {
      if (!entries.has(id)) entries.set(id, entry!);
      live.add(entry!);
      for (const table of shape.targets()) watch(entry!, table);
    };
    const view = makeView({
      id: `replica:${id}`,
      getKey: shape.getKey,
      accepts: shape.accepts,
      keyOf: shape.keyOf,
      decorate: options.decorate,
      load: (subset) => options.load(entry!.info, subset),
      attach: (each) => {
        views.add(each);
        attach();
      },
      detach: (each) => {
        if (entries.get(id) === entry) entries.delete(id);
        live.delete(entry!);
        views.delete(each);
        unwatch(entry!);
      },
      fork: options.fork,
      runPromise: options.runPromise,
    });
    views.add(view);
    const info: SourceInfo<T> = {
      ...shape.info,
      id,
      view,
      service: options.service(),
    };
    const source = Object.assign(view.collection, {
      cachedOnly: cached,
      [SOURCE]: info,
    }) as Source<any>;
    entry = { source, info, attached: new Map(), wants: shape.wants };
    attach();
    return source;
  };

  const at = (
    keys: Keys,
    single: string | null,
    cachedOnly: boolean,
  ): Source<any> => {
    const table = options.tableOf(keys);
    const current = () => [options.tableOf(keys)];
    const id = `at:${table.path}${single === null ? '' : `#${single}`}${cachedOnly ? ':cached' : ''}`;
    return sourceOf(
      id,
      {
        info: {
          kind: 'at',
          cachedOnly,
          keys: table.keys,
          selector: table.keys,
          single,
          tables: Effect.sync(current),
        },
        getKey: options.rowId,
        accepts: (rowId) => single === null || rowId === single,
        keyOf: (_path, rowId) => rowId,
        targets: current,
        wants: (each) => each.path === table.path,
      },
      () => at(keys, single, true),
    );
  };

  const group = (selector: Selector, cachedOnly: boolean): Source<any> => {
    const id = `group:${options.name}:${canonical(selector)}${cachedOnly ? ':cached' : ''}`;
    return sourceOf(
      id,
      {
        info: {
          kind: 'group',
          cachedOnly,
          keys: {},
          selector,
          single: null,
          tables: options.tablesOf(selector),
        },
        getKey: (row) =>
          groupKeyOf(
            options.pathOf(keysOfRow(options.names, row)),
            options.rowId(row),
          ),
        accepts: () => true,
        keyOf: groupKeyOf,
        targets: () =>
          options.known().filter((table) => fits(selector, table.keys)),
        wants: (table) => fits(selector, table.keys),
      },
      () => group(selector, true),
    );
  };

  const added = (table: T) => {
    for (const entry of Array.from(live))
      if (entry.wants(table)) watch(entry, table);
  };

  const evicted = (table: T) => {
    for (const entry of live) {
      entry.attached.get(table)?.();
      entry.attached.delete(table);
    }
  };

  const unused = (entry: Entry<T>, table: T) => {
    if (entry.info.view.busy()) return false;
    if (entry.info.kind === 'at') return entry.attached.has(table);
    const { selector } = entry.info;
    if (!fits(selector, table.keys)) return false;
    return !options
      .known()
      .some((each) => fits(selector, each.keys) && each.busy());
  };

  const idle = (table: T) => {
    for (const entry of Array.from(live))
      if (unused(entry, table))
        options.fork(
          Effect.promise(() => entry.source.cleanup().catch(() => undefined)),
        );
  };

  const close = Effect.suspend(() =>
    Effect.forEach(
      Array.from(views),
      (view) =>
        Effect.promise(() => view.collection.cleanup().catch(() => undefined)),
      { discard: true },
    ),
  );

  return { at, group, added, idle, evicted, close };
};
