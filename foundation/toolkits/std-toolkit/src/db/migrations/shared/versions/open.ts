import { Effect } from 'effect';
import {
  OperationFailure,
  splitVersionedName,
  type StdTableContract,
  type TableDefinition,
} from '../../../std-table/index.js';
import { versionContract } from './prefix.js';
import { liveVersion } from './record.js';

export const openVersion = (
  physical: StdTableContract,
  table: Pick<TableDefinition, 'logicalName' | 'globalSecondaryIndexes'>,
): StdTableContract => {
  const { name, version } = splitVersionedName(table.logicalName);
  if (version === 1) return physical;
  const contract = versionContract(physical, table, version);
  let isReady = false;
  const ready = Effect.suspend(() =>
    isReady
      ? Effect.void
      : Effect.flatMap(liveVersion(physical), (live) => {
          if (live === version) {
            isReady = true;
            return Effect.void;
          }
          return Effect.fail(
            new OperationFailure({
              cause: new Error(
                `std-toolkit: table "${name}" is ${
                  live === null ? 'not set up' : `on v${live}`
                }, and this code reads v${version}. Run setup with the table's migrations before the table is used.`,
              ),
            }),
          );
        }),
  );
  return {
    getItem: (key, options) =>
      Effect.andThen(ready, contract.getItem(key, options)),
    queryItems: (request) =>
      Effect.andThen(ready, contract.queryItems(request)),
    scanItems: (request) => Effect.andThen(ready, contract.scanItems(request)),
    writeItem: (put) => Effect.andThen(ready, contract.writeItem(put)),
    transactWriteItems: (items) =>
      Effect.andThen(ready, contract.transactWriteItems(items)),
    hardDeleteItem: (key) =>
      Effect.andThen(ready, contract.hardDeleteItem(key)),
    hardDeleteEntityItems: (entity) =>
      Effect.andThen(ready, contract.hardDeleteEntityItems(entity)),
    hardDeleteAllItems: () =>
      Effect.andThen(ready, contract.hardDeleteAllItems()),
  };
};
