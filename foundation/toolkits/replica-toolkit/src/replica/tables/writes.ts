import { Effect } from 'effect';
import type { Collection } from '@tanstack/db';
import type {
  GroupTarget,
  ReplicaStorageError,
  ReplicaStorageShape,
  Target,
} from '../../contract/index.js';
import type { RowSync } from './definition.js';
import { sourceInfo } from './reads.js';
import type { Info } from './service.js';
import { overlayIn } from './unsent.js';
import type { UnsentChanges } from './unsent.js';

type Waits = Effect.Effect<
  ReadonlyArray<Effect.Effect<void>>,
  ReplicaStorageError
>;

const REFRESH_WAIT = 30_000;

const pending = (op: 'insert' | 'update'): RowSync => ({
  status: 'pending',
  op,
});

const viewOf = (info: Info) => info.view.collection as Collection<any, string>;

export const strip = (row: object): object =>
  Object.fromEntries(
    Object.entries(row).filter(
      ([field]) => !field.startsWith('$') || field === '$key',
    ),
  );

export const insertRow = (info: Info, row: object): void => {
  const { spec } = info.service;
  viewOf(info).insert({
    ...spec.decorate(row, spec.rows.id(row), info.keys),
    $sync: pending('insert'),
  });
};

export const updateRow = (
  info: Info,
  id: string,
  change: (draft: any) => void,
): void => {
  const view = viewOf(info);
  if (!view.has(id)) return;
  view.update(id, (draft: any) => {
    change(draft);
    draft.$sync = pending('update');
  });
};

export const deleteRow = (info: Info, id: string): void => {
  const view = viewOf(info);
  if (view.has(id)) view.delete(id);
};

export const waited = (
  waits: Waits,
): Effect.Effect<void, ReplicaStorageError> =>
  Effect.flatMap(waits, (all) =>
    Effect.raceFirst(
      Effect.all(all, { concurrency: 'unbounded', discard: true }),
      Effect.sleep(REFRESH_WAIT),
    ),
  );

export const answered = (
  confirmed: Effect.Effect<{ readonly outdated: boolean }, ReplicaStorageError>,
  refreshed: Effect.Effect<void, ReplicaStorageError>,
): Effect.Effect<void, ReplicaStorageError> =>
  Effect.flatMap(confirmed, ({ outdated }) =>
    outdated ? refreshed : Effect.void,
  );

export const writes = {
  unsent: (storage: ReplicaStorageShape): UnsentChanges => overlayIn(storage),
  at: (source: unknown): Target => {
    const info = sourceInfo(source);
    return info.service.access.target(info);
  },
  group: (source: unknown): GroupTarget => {
    const info = sourceInfo(source);
    return { refresh: Effect.asVoid(info.service.access.refresh(info)) };
  },
};
