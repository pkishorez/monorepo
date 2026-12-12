import { Effect, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { makeDeterministicContract } from '../../std-table/__tests__/deterministic-contract.js';
import { StdTable } from '../../std-table/table/index.js';
import { makeNodeSQLite } from '../drivers/node/index.js';
import { SQLite } from '../index.js';

const localTable = StdTable.define('mixed-local').primary('pk', 'sk').build();
const remoteTable = StdTable.define('mixed-remote').primary('pk', 'sk').build();
const schema = EntityESchema.make('Record', 'id', {
  label: Schema.String,
}).build();
const localRecord = localTable.entity(schema).primary().build();
const remoteRecord = remoteTable.entity(schema).primary().build();
const local = StdTable.make(localTable, { records: localRecord });
const remote = StdTable.make(remoteTable, { records: remoteRecord });

describe('mixed Table bindings', () => {
  it('composes distinct definitions backed by SQLite and another runtime', async () => {
    const database = makeNodeSQLite({ path: ':memory:' });
    const sqlite = SQLite.bind(local, { database, mode: 'persistent' });
    const deterministic = makeDeterministicContract(remote.meta.logicalName);
    await Effect.runPromise(sqlite.setup);

    const result = await Effect.runPromise(
      Effect.all([
        local.entities.records.insert({ id: 'local', label: 'SQLite' }),
        remote.entities.records.insert({
          id: 'remote',
          label: 'deterministic',
        }),
      ]).pipe(Effect.provide(Layer.merge(sqlite.layer, deterministic.layer))),
    );

    expect(result.map(({ value }) => value.label)).toEqual([
      'SQLite',
      'deterministic',
    ]);
  });
});
