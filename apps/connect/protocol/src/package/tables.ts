import { Effect, Schema } from 'effect';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';
import { TABLES_FILE } from './manifest.js';

export class TablesUnreadable extends Schema.TaggedError<TablesUnreadable>()(
  'TablesUnreadable',
  { why: Schema.String },
) {
  override get message() {
    return `${TABLES_FILE} cannot be read: ${this.why}`;
  }
}

export const readTables = (
  text: string,
): Effect.Effect<ReadonlyArray<TableSnapshot>, TablesUnreadable> =>
  Effect.gen(function* () {
    const json = yield* Effect.try({
      try: () => JSON.parse(text) as unknown,
      catch: () => new TablesUnreadable({ why: 'it is not JSON' }),
    });
    if (!Array.isArray(json))
      return yield* new TablesUnreadable({ why: 'it is not a list of tables' });
    return yield* Effect.forEach(json, (table) =>
      Effect.mapError(
        TableSnapshot.parse(table),
        () =>
          new TablesUnreadable({
            why: 'a table is not a std-toolkit snapshot',
          }),
      ),
    );
  });
