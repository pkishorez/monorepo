import { Migrations } from '../../migrations/index.js';
import { Effect, Layer } from 'effect';
import {
  conformanceTable,
  runSharedConformance,
  runStorageConformance,
  type PortableConformanceAdapter,
} from '../../std-table/__tests__/conformance/index.js';
import { DurableObjectSQLite } from '../drivers/durable-object/index.js';
import { NodeSQLite } from '../drivers/node/index.js';
import { SQLite } from '../index.js';
import type { SQLiteDriver } from '../shared/database/index.js';
import { fakeDurableObjectStorage } from './drivers.js';

const makeLayer = (database: SQLiteDriver) => {
  const setup = SQLite.setup(Migrations.make(conformanceTable), {
    mode: 'persistent',
    database,
    tableName: 'portable-conformance',
  });
  const layer = SQLite.layer(conformanceTable, {
    database,
    tableName: 'portable-conformance',
  });
  return Layer.unwrap(setup.pipe(Effect.as(layer)));
};

const node: PortableConformanceAdapter = {
  name: 'SQLite node',
  makeLayer: () => makeLayer(NodeSQLite.database({ path: ':memory:' })),
};

runStorageConformance(node);
runSharedConformance(node);

runStorageConformance({
  name: 'SQLite Durable Object',
  makeLayer: () =>
    makeLayer(
      DurableObjectSQLite.database({ storage: fakeDurableObjectStorage() }),
    ),
});
