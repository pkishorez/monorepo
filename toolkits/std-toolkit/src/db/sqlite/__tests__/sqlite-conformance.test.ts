import { Effect, Layer } from 'effect';
import { makeBetterSQLite3 } from '../drivers/better-sqlite3/index.js';
import { makeNodeSQLite } from '../drivers/node/index.js';
import { SQLite } from '../index.js';
import {
  conformanceTable,
  runConformanceSuite,
} from '../../std-table/__tests__/conformance.js';

const makeLayer = (database: ReturnType<typeof makeNodeSQLite>) => {
  const binding = SQLite.bind(conformanceTable, {
    mode: 'persistent',
    database,
  });
  return Layer.unwrap(binding.setup.pipe(Effect.as(binding.layer)));
};

runConformanceSuite({
  name: 'SQLite node',
  makeLayer: () => makeLayer(makeNodeSQLite({ path: ':memory:' })),
});

runConformanceSuite({
  name: 'SQLite better-sqlite3',
  makeLayer: () => makeLayer(makeBetterSQLite3({ path: ':memory:' })),
});
