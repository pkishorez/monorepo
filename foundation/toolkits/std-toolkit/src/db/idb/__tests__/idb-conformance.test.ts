import 'fake-indexeddb/auto';

import { Effect, Layer } from 'effect';
import { Migrations } from '../../migrations/index.js';
import { IDB } from '../index.js';
import {
  conformanceTable,
  runStorageConformance,
} from '../../std-table/__tests__/conformance/index.js';

let databaseNumber = 0;

runStorageConformance({
  name: 'IndexedDB',
  makeLayer: () => {
    const database = IDB.database({
      name: `portable-conformance-${++databaseNumber}`,
    });
    return Layer.unwrap(
      IDB.setup(Migrations.make(conformanceTable), {
        database,
        tableName: 'portable-conformance',
        mode: 'persistent',
      }).pipe(
        Effect.as(
          IDB.layer(conformanceTable, {
            database,
            tableName: 'portable-conformance',
          }),
        ),
      ),
    );
  },
});
