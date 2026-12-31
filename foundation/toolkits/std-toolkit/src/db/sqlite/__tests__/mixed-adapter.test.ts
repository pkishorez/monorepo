import { Migrations } from '../../migrations/index.js';
import { Effect, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { makeDeterministicContract } from '../../std-table/__tests__/deterministic-contract.js';
import { StdTable } from '../../std-table/table/index.js';
import { NodeSQLite } from '../drivers/node/index.js';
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
    const database = NodeSQLite.database({ path: ':memory:' });
    const setup = SQLite.setup(Migrations.make(local), {
      database,
      tableName: 'mixed-local',
      mode: 'persistent',
    });
    const layer = SQLite.layer(local, { database, tableName: 'mixed-local' });
    const deterministic = makeDeterministicContract(remote.meta.logicalName);
    await Effect.runPromise(setup);

    const result = await Effect.runPromise(
      Effect.all([
        local.entities.records.insert({ id: 'local', label: 'SQLite' }),
        remote.entities.records.insert({
          id: 'remote',
          label: 'deterministic',
        }),
      ]).pipe(Effect.provide(Layer.merge(layer, deterministic.layer))),
    );

    expect(result.map(({ value }) => value.label)).toEqual([
      'SQLite',
      'deterministic',
    ]);
  });
});
