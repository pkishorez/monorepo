import {
  TableSnapshot,
  type SnapshotChange,
} from '../../../../snapshot/index.js';

/**
 * Whether a physical table's data must survive every schema change
 * (`persistent`) or may be thrown away when one is not safe (`disposable`).
 */
export type TableMode = 'persistent' | 'disposable';

export type SetupRefusedReason =
  | 'breaking'
  | 'mode-change'
  | 'unreadable'
  | 'replaces-table'
  | 'renames-table'
  | 'keys-differ'
  | 'newer-version'
  | 'unsupported-version'
  | 'already-running';

/**
 * Setup refused to touch a persistent table.
 *
 * It never wipes one: the fix is a code change, or a new version of the table.
 */
export class SetupRefused extends Error {
  readonly _tag = 'SetupRefused';

  constructor(
    readonly table: string,
    readonly reason: SetupRefusedReason,
    readonly changes: readonly SnapshotChange[] = [],
    readonly cause?: unknown,
  ) {
    super(refusalMessage(table, reason, changes));
    this.name = 'SetupRefused';
  }
}

const refusalMessage = (
  table: string,
  reason: SetupRefusedReason,
  changes: readonly SnapshotChange[],
) => {
  switch (reason) {
    case 'breaking':
      return [
        `std-toolkit: persistent table "${table}" cannot be set up: its stored data was written under a contract this change breaks.`,
        '',
        TableSnapshot.renderChanges(changes),
        '',
        'Nothing was changed. If only the shape of an entity changed, undo the edit and add it as a new version of that entity, with evolve. If its keys changed, or an entity went, define the next version of the table and add a step to its migrations.',
      ].join('\n');
    case 'mode-change':
      return `std-toolkit: table "${table}" is persistent and cannot become disposable. Nothing was changed. Use a new physical table name to start a disposable table.`;
    case 'replaces-table':
      return [
        `std-toolkit: table "${table}" cannot take this change in place: the database can only make it by replacing the table, which deletes its data. Nothing was changed. Add a global secondary index instead, or set up a new table, with its own name.`,
        ...(changes.length === 0
          ? []
          : ['', TableSnapshot.renderChanges(changes)]),
      ].join('\n');
    case 'renames-table':
      return `std-toolkit: DynamoDB table "${table}" cannot get a new physical name under the same resource: Alchemy would replace it and delete the old table. Nothing was changed. Set the new name up with an id of its own.`;
    case 'keys-differ':
      return `std-toolkit: DynamoDB table "${table}" has other keys or indexes than the code declares, and setup never changes an existing table's keys. Nothing was changed. Deploy the change through DynamoDB.setup in @kestack/std-toolkit/alchemy, or use a new table name.`;
    case 'newer-version':
      return `std-toolkit: table "${table}" is on a newer version than this code knows. Nothing was changed. Run the newer code.`;
    case 'unsupported-version':
      return `std-toolkit: table "${table}" is on an older version than its migrations start from. Nothing was changed. Put the missing step back, or start a new table.`;
    case 'already-running':
      return `std-toolkit: table "${table}" is being migrated by another setup. This one changed nothing. Run it again when the other is done.`;
    case 'unreadable':
      return `std-toolkit: persistent table "${table}" has a stored snapshot this version of std-toolkit cannot read, so its data cannot be checked. Nothing was changed.`;
  }
};
