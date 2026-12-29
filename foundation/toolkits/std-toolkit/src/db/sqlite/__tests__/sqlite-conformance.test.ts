import { Effect, Layer } from 'effect';
import {
  conformanceTable,
  runSharedConformance,
  runStorageConformance,
  type PortableConformanceAdapter,
} from '../../std-table/__tests__/conformance/index.js';
import { makeDurableObjectSQLite } from '../drivers/durable-object/index.js';
import { makeNodeSQLite } from '../drivers/node/index.js';
import { SQLite } from '../index.js';
import type { SQLiteDriver } from '../shared/database/index.js';
import { fakeDurableObjectStorage } from './drivers.js';

const makeLayer = (database: SQLiteDriver) => {
  const binding = SQLite.bind(conformanceTable, {
    mode: 'persistent',
    database,
  });
  return Layer.unwrap(binding.setup.pipe(Effect.as(binding.layer)));
};

const node: PortableConformanceAdapter = {
  name: 'SQLite node',
  makeLayer: () => makeLayer(makeNodeSQLite({ path: ':memory:' })),
};

runStorageConformance(node);
runSharedConformance(node);

runStorageConformance({
  name: 'SQLite Durable Object',
  makeLayer: () =>
    makeLayer(makeDurableObjectSQLite({ storage: fakeDurableObjectStorage() })),
});
