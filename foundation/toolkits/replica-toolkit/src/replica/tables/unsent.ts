import { withChangeTracking } from '@tanstack/db';
import type { ReplicaStorageShape, Unsent } from '../../contract/index.js';
import type { Change, LiveTable } from './table/index.js';

type Put = Extract<Change, { readonly _tag: 'put' }>;

type Shown = Pick<Put, 'row' | 'pending'>;

interface Mutated {
  readonly id: string;
  readonly order: number;
  readonly changes: ReadonlyArray<Unsent>;
}

export interface UnsentChanges {
  readonly put: (
    id: string,
    order: number,
    changes: ReadonlyArray<Unsent>,
  ) => void;
  readonly drop: (id: string) => void;
}

interface Overlay extends UnsentChanges {
  readonly over: (table: LiveTable) => LiveTable;
}

const updated = (now: Shown, change: (draft: any) => void): Shown => {
  try {
    return {
      row: { ...now.row, ...withChangeTracking(now.row, change) },
      pending: now.pending ?? 'update',
    };
  } catch {
    return now;
  }
};

const changed = (now: Shown | undefined, one: Unsent): Shown | undefined => {
  if (one.op === 'insert')
    return { row: now?.row ?? one.row, pending: 'insert' };
  if (one.op === 'delete' || now === undefined) return undefined;
  return updated(now, one.change);
};

const plain = (id: string, row: object | undefined): Change =>
  row === undefined ? { _tag: 'remove', id } : { _tag: 'put', id, row };

const byOrder = (left: Mutated, right: Mutated) =>
  left.order - right.order || (left.id < right.id ? -1 : 1);

const makeOverlay = (): Overlay => {
  const mutated = new Map<string, Mutated>();
  const listeners = new Map<string, Set<(ids: ReadonlySet<string>) => void>>();
  let rows = new Map<string, Map<string, Array<Unsent>>>();

  const arrange = () => {
    rows = new Map();
    for (const { changes } of [...mutated.values()].sort(byOrder))
      for (const change of changes) {
        const table = rows.get(change.path) ?? new Map<string, Array<Unsent>>();
        rows.set(change.path, table);
        table.set(change.id, [...(table.get(change.id) ?? []), change]);
      }
  };

  const tell = (changes: ReadonlyArray<Unsent>) => {
    for (const path of new Set(changes.map((change) => change.path))) {
      const ids = new Set(
        changes.filter((one) => one.path === path).map(({ id }) => id),
      );
      for (const listener of listeners.get(path) ?? []) listener(ids);
    }
  };

  const shown = (
    path: string,
    id: string,
    saved: object | undefined,
  ): Change => {
    const found = (rows.get(path)?.get(id) ?? []).reduce<Shown | undefined>(
      changed,
      saved === undefined ? undefined : { row: saved },
    );
    return found === undefined
      ? { _tag: 'remove', id }
      : { _tag: 'put', id, ...found };
  };

  const over = (table: LiveTable): LiveTable => {
    const { path } = table;
    return {
      ...table,
      watch: (listener) => {
        const show = (ids: ReadonlySet<string>) =>
          listener([...ids].map((id) => shown(path, id, table.row(id))));
        const here = listeners.get(path) ?? new Set();
        listeners.set(path, here.add(show));
        const stop = table.watch((changes) =>
          listener(
            changes.map((change) =>
              shown(
                path,
                change.id,
                change._tag === 'put' ? change.row : undefined,
              ),
            ),
          ),
        );
        show(new Set(rows.get(path)?.keys()));
        return () => {
          const ids = rows.get(path)?.keys() ?? [];
          listener(Array.from(ids, (id) => plain(id, table.row(id))));
          here.delete(show);
          if (here.size === 0) listeners.delete(path);
          stop();
        };
      },
    };
  };

  return {
    over,
    put: (id, order, changes) => {
      const before = mutated.get(id)?.changes ?? [];
      mutated.set(id, { id, order, changes });
      arrange();
      tell([...before, ...changes]);
    },
    drop: (id) => {
      const before = mutated.get(id);
      if (before === undefined) return;
      mutated.delete(id);
      arrange();
      tell(before.changes);
    },
  };
};

export const overlayIn = (storage: ReplicaStorageShape): Overlay =>
  storage.local('@kestack/replica-toolkit/unsent', makeOverlay);
