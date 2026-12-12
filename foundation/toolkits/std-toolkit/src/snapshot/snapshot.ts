import type { Effect } from 'effect';
import type {
  SnapshotChange,
  SnapshotDecodeError,
  TableSnapshot as TableSnapshotDocument,
} from './shared/document/index.js';
import { captureTableSnapshot, type TableSource } from './capture/index.js';
import {
  parseTableSnapshot,
  referencesIn,
  serializeTableSnapshot,
} from './shared/document/index.js';
import { diffTableSnapshot } from './diff/index.js';
import { changeLabel, renderSnapshotChanges } from './renderer/index.js';

export type TableSnapshot = TableSnapshotDocument;

export const TableSnapshot = {
  capture: (table: TableSource): TableSnapshot => captureTableSnapshot(table),
  parse: (input: unknown): Effect.Effect<TableSnapshot, SnapshotDecodeError> =>
    parseTableSnapshot(input),
  serialize: (
    snapshot: TableSnapshot,
  ): Effect.Effect<unknown, SnapshotDecodeError> =>
    serializeTableSnapshot(snapshot),
  diff: (
    previous: TableSnapshot,
    current: TableSnapshot,
  ): readonly SnapshotChange[] => diffTableSnapshot(previous, current),
  renderChanges: (changes: readonly SnapshotChange[]): string =>
    renderSnapshotChanges(changes),
  changeLabel: (change: SnapshotChange): string => changeLabel(change),
  /** The ESchema identities a version's shape names. */
  references: (shape: unknown): ReadonlySet<string> => referencesIn(shape),
} as const;
