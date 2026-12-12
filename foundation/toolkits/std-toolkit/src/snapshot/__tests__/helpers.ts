import { buildESchemaDefinitions } from '../capture/eschema-capture.js';
import type { TableSnapshot } from '../index.js';

export const snapshotOf = (...eschemas: readonly object[]): TableSnapshot => ({
  logicalName: 'app',
  topology: {
    primary: { pk: 'pk', sk: 'sk' },
    localSecondaryIndexes: [],
    globalSecondaryIndexes: [],
  },
  entities: [],
  schemas: buildESchemaDefinitions(eschemas.map((eschema) => ({ eschema }))),
});
