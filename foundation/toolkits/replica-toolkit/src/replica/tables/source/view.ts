import { BasicIndex, createCollection } from '@tanstack/db';
import type { Collection, LoadSubsetOptions, SyncConfig } from '@tanstack/db';
import { Effect, Exit, Scope } from 'effect';
import type { Keys } from './select.js';

type SyncParams = Parameters<SyncConfig<object, string>['sync']>[0];

export type RowChange =
  | {
      readonly _tag: 'put';
      readonly id: string;
      readonly row: object;
      readonly pending?: 'insert' | 'update' | undefined;
    }
  | { readonly _tag: 'remove'; readonly id: string };

export interface From {
  readonly path: string;
  readonly keys: Keys;
}

export interface View {
  readonly collection: Collection<any, string>;
  readonly busy: () => boolean;
  readonly push: (from: From, changes: ReadonlyArray<RowChange>) => void;
}

export interface ViewOptions {
  readonly id: string;
  readonly getKey: (row: object) => string;
  readonly accepts: (id: string) => boolean;
  readonly keyOf: (path: string, id: string) => string;
  readonly decorate: (row: object, id: string, keys: Keys) => object;
  readonly load: (
    subset: LoadSubsetOptions,
  ) => Effect.Effect<unknown, unknown, Scope.Scope>;
  readonly attach: (view: View) => void;
  readonly detach: (view: View) => void;
  readonly fork: (effect: Effect.Effect<void>) => void;
  readonly runPromise: (effect: Effect.Effect<void, unknown>) => Promise<void>;
}

export const makeView = (options: ViewOptions): View => {
  const demands = new Map<LoadSubsetOptions, Scope.Closeable>();
  const present = new Set<string>();
  let params: SyncParams | null = null;
  let started = false;

  const write = (from: From, change: RowChange) => {
    const key = options.keyOf(from.path, change.id);
    if (change._tag === 'put') {
      const row = options.decorate(change.row, change.id, from.keys);
      const op = change.pending;
      params!.write({
        type: present.has(key) ? 'update' : 'insert',
        value:
          op === undefined ? row : { ...row, $sync: { status: 'pending', op } },
      });
      present.add(key);
    } else if (present.has(key)) {
      params!.write({ type: 'delete', key });
      present.delete(key);
    }
  };

  const push = (from: From, changes: ReadonlyArray<RowChange>) => {
    if (params === null) return;
    const kept = changes.filter(({ id }) => options.accepts(id));
    if (kept.length === 0) return;
    params.begin();
    for (const change of kept) write(from, change);
    params.commit();
  };

  const close = (demand: Scope.Closeable) =>
    options.fork(Scope.close(demand, Exit.void));

  const sync = (given: SyncParams) => {
    params = given;
    given.markReady();
    if (started) options.attach(view);
    started = true;
    return {
      loadSubset: (subset: LoadSubsetOptions) => {
        const demand = Scope.makeUnsafe();
        demands.set(subset, demand);
        return options.runPromise(
          Effect.asVoid(Scope.provide(options.load(subset), demand)),
        );
      },
      unloadSubset: (subset: LoadSubsetOptions) => {
        const demand = demands.get(subset);
        if (demand === undefined) return;
        demands.delete(subset);
        close(demand);
      },
      cleanup: () => {
        params = null;
        options.detach(view);
        present.clear();
        for (const demand of demands.values()) close(demand);
        demands.clear();
      },
    };
  };

  const view: View = {
    collection: undefined as never,
    busy: () => demands.size > 0,
    push,
  };
  (view as { collection: Collection<any, string> }).collection =
    createCollection<object, string>({
      id: options.id,
      getKey: options.getKey,
      gcTime: 0,
      autoIndex: 'eager',
      defaultIndexType: BasicIndex,
      startSync: true,
      syncMode: 'on-demand',
      sync: { rowUpdateMode: 'full', sync },
    }) as Collection<any, string>;
  return view;
};
