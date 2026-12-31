# @kestack/std-toolkit/dynamodb

DynamoDB adapter for StdTable, with create and delete helpers for DynamoDB Local.

## Big picture

DynamoDB is the reference topology every other adapter mirrors. `DynamoDB.layer` runs a StdTable on one physical table through `aws4fetch`, so no AWS SDK is required. Its layer supplies the StdTable operations and nothing else: there are no native reads, expression updates, or batch writes, so every write goes through `insert`, `update`, or `getAndUpdate` and application code never handles DynamoDB attribute values ([ADR 0015](../../../docs/adr/0015-rich-values-encoded-storage-key-paths.md)). The layer never touches the table's schema. `DynamoDB.setup`, under a required `mode`, creates a missing table, refuses one whose keys differ from the code's, moves an older version of it up, reindexes, and records the snapshot. That one is for DynamoDB Local and tests, and `DynamoDB.deleteTable` removes the table again. A deployed table comes from the `DynamoDB.setup` in [`@kestack/std-toolkit/alchemy`](../../../README.md#kestackstd-toolkitalchemy), which creates every index too and checks the table before Alchemy changes it. Nothing replaces or wipes a DynamoDB table, in either mode: any index change other than adding a global secondary index is refused, and so is another physical name under the same Alchemy id, since Alchemy would replace the table and delete the old one. A big table can be migrated in several `parts` at once. Divergences are in [CONTEXT.md](CONTEXT.md); shared vocabulary is in [db/CONTEXT.md](../CONTEXT.md).

## Install

See the [top README](../../../README.md).

## Exports

### `@kestack/std-toolkit/dynamodb`

| Export                        | What it does                                                                                                         |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `DynamoDB.database`           | Opens a region with credentials; nothing connects until it is used.                                                  |
| `DynamoDB.setup`              | Creates the table or brings it up to date, from its migrations, under a mode; `parts` sets how many readers move it. |
| `DynamoDB.layer`              | Runs a StdTable on a table that is set up. `tableName` names the physical table.                                     |
| `DynamoDB.deleteTable`        | Deletes the physical table.                                                                                          |
| `DynamoDB.describeTable`      | Reads the physical table's keys and indexes; `undefined` when it does not exist.                                     |
| `DynamoDB.getTableDefinition` | Projects a StdTable's topology into a `CreateTable`-shaped definition without credentials.                           |
| `DynamoDBNativeError`         | Tagged error wrapping a failed request about the table itself, with its operation and cause.                         |
| `SetupRefused`                | Error raised when setup would lose data or cannot go on, with a `reason`; nothing is changed.                        |
| `MigrationFailed`             | Error raised when rows could not be moved to a new version; the old one is still live.                               |

## Usage

### Create the table, run the program, delete the table

Against DynamoDB Local, `setup` creates the table first, and `deleteTable` removes it afterwards; in production the deploy creates it.

```ts
import { Effect } from 'effect';
import { Migrations } from '@kestack/std-toolkit/migrations';
import { StdTable } from '@kestack/std-toolkit/table';
import { DynamoDB } from '@kestack/std-toolkit/dynamodb';

const table = StdTable.define('board').primary('pk', 'sk').build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const board = StdTable.make(table, { tasks });

const database = DynamoDB.database({
  region: 'local',
  endpoint: 'http://localhost:8090',
  credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
});
const at = { database, tableName: 'board' };

const program = Effect.gen(function* () {
  yield* DynamoDB.setup(Migrations.make(board), { ...at, mode: 'disposable' });
  return yield* saveAndRead.pipe(
    Effect.provide(DynamoDB.layer(board, at)),
    Effect.ensuring(Effect.orDie(DynamoDB.deleteTable(at))),
  );
});
```

- `tableName` is always given. Put the stage in it where stages share an account.
- `endpoint` is optional; omit it for a real region.
- `credentials` accepts static keys or a provider; see `DynamoDBCredentialsInput`.
- `pnpm dev:dynamodb` starts DynamoDB Local on port 8090 for the test suite.
