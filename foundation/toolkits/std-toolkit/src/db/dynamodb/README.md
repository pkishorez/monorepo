# @kestack/std-toolkit/db/dynamodb

DynamoDB adapter for StdTable, with create and delete helpers for DynamoDB Local.

## Big picture

DynamoDB is the reference topology every other adapter mirrors. `DynamoDB.bind` binds a StdTable to one physical table through `aws4fetch`, so no AWS SDK is required. Its layer supplies the StdTable operations and nothing else: there are no native reads, expression updates, or batch writes, so every write goes through `insert`, `update`, or `getAndUpdate` and application code never handles DynamoDB attribute values ([ADR 0015](../../../docs/adr/0015-rich-values-encoded-storage-key-paths.md)). The layer never touches the table's schema. The binding's `setup`, under a required `mode`, creates a missing table, refuses one whose keys differ from the code's, then checks and records the snapshot; it never wipes or re-keys a table. Deployed tables come from `DynamoDB.table` in [`@kestack/std-toolkit/alchemy`](../../../README.md#std-toolkitalchemy), which takes a required `mode` and creates every index. The table keeps its snapshot in its own items, like every adapter's; that resource checks it at deploy, before Alchemy changes the table, and writes it after. Nothing replaces or wipes a DynamoDB table: in either mode, a breaking change, or any index change other than adding a global secondary index, fails the deploy, and the way past it is a new `DynamoDB.table` resource, with its own id and table name: renaming the table under the same resource would make Alchemy replace it and delete the old one, so that is refused too. For DynamoDB Local and tests, `DynamoDB.createTable` creates the table if it is missing and `DynamoDB.deleteTable` removes it. Divergences are in [CONTEXT.md](CONTEXT.md); shared vocabulary is in [db/CONTEXT.md](../CONTEXT.md).

## Install

See the [top README](../../../README.md).

## Exports

### `@kestack/std-toolkit/db/dynamodb`

| Export                        | What it does                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------- |
| `DynamoDB.bind`               | Binds a StdTable to a DynamoDB table; returns `tableName`, `layer`, and `setup`.            |
| `DynamoDB.createTable`        | Creates the physical table and its indexes if missing, then waits until it is active.       |
| `DynamoDB.deleteTable`        | Deletes the physical table.                                                                 |
| `DynamoDB.describeTable`      | Reads the physical table's keys and indexes; `undefined` when it does not exist.            |
| `DynamoDB.getTableDefinition` | Projects a StdTable's topology into a `CreateTable`-shaped definition without credentials.  |
| `DynamoDBNativeError`         | Tagged error wrapping a failed `createTable` or `deleteTable` with its operation and cause. |

## Usage

### Create the table, run the program, delete the table

Against DynamoDB Local, the binding's `setup` creates the table first, and `deleteTable` removes it afterwards; in production the Alchemy target creates it.

```ts
import { Effect } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { DynamoDB } from '@kestack/std-toolkit/db/dynamodb';

const table = StdTable.define('board').primary('pk', 'sk').build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const board = StdTable.make(table, { tasks });

const config = {
  tableName: 'board',
  region: 'local',
  endpoint: 'http://localhost:8090',
  credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
};
const dynamodb = DynamoDB.bind(board, { ...config, mode: 'disposable' });

const program = Effect.gen(function* () {
  yield* dynamodb.setup;
  return yield* saveAndRead.pipe(
    Effect.provide(dynamodb.layer),
    Effect.ensuring(Effect.orDie(DynamoDB.deleteTable(config))),
  );
});
```

- `mode` is required by `bind` only; `createTable`, `deleteTable`, and `describeTable` take the config without it.
- `endpoint` is optional; omit it for a real region.
- `credentials` accepts static keys or a provider; see `DynamoDBCredentialsInput`.
- `pnpm dynamodb:local` starts DynamoDB Local on port 8090 for the test suite.
