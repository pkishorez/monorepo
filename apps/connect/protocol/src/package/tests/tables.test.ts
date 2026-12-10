import { Effect, Exit, Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';
import { describe, expect, it } from 'vitest';
import { readTables } from '../index.js';

const table = () => {
  const definition = StdTable.define('rows').primary('pk', 'sk').build();
  const rows = definition
    .entity(EntityESchema.make('Row', 'id', { text: Schema.String }).build())
    .primary({ pk: ['text'] })
    .build();
  return StdTable.make(definition, { rows });
};

describe('tables.json', () => {
  it('reads the snapshot of every table a Plugin declares', async () => {
    const snapshot = await Effect.runPromise(
      TableSnapshot.serialize(TableSnapshot.capture(table())),
    );
    const read = await Effect.runPromise(
      readTables(JSON.stringify([snapshot])),
    );
    expect(read.map(({ logicalName }) => logicalName)).toEqual(['rows']);
  });

  it('refuses what is not a list of table snapshots', async () => {
    for (const text of ['nope', '{}', '[{"logicalName":"rows"}]'])
      expect(
        Exit.isFailure(await Effect.runPromiseExit(readTables(text))),
      ).toBe(true);
  });
});
