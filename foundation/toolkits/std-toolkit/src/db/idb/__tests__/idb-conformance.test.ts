import 'fake-indexeddb/auto';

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
      databaseName: `portable-conformance-${++databaseNumber}`,
    });
    return IDB.bind(conformanceTable, { mode: 'disposable', database }).layer;
  },
});
