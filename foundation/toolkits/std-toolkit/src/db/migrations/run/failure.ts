/**
 * Rows of the old version could not be moved to the new one.
 *
 * The table is still on the old version, with every row it had, and the next
 * setup starts the migration again.
 */
export class MigrationFailed extends Error {
  readonly _tag = 'MigrationFailed';

  constructor(
    readonly table: string,
    readonly from: number,
    readonly to: number,
    readonly failed: number,
    /** The first few, each with the row it is about. */
    readonly errors: readonly string[],
  ) {
    super(
      [
        `std-toolkit: table "${table}" could not move from v${from} to v${to}: ${failed} ${failed === 1 ? 'row' : 'rows'} failed. It is still on the version it had, with nothing lost.`,
        '',
        ...errors,
      ].join('\n'),
    );
    this.name = 'MigrationFailed';
  }
}
