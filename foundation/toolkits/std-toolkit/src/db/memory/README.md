# @kestack/std-toolkit/memory

Dependency-free, ephemeral in-memory adapter that implements the full StdTable contract in any JavaScript runtime.

## Big picture

Memory has no config, mode, platform driver or setup: nothing outlives the table, so there is no snapshot to keep or check. Each `Memory.layer` call creates one isolated empty table; everything given that layer shares its state, and all state is gone when the layer is unreachable. Reads are strongly consistent and writes are atomic, so it is the default for tests, stories, and the sync instance's Sync Store. Divergences are in [CONTEXT.md](CONTEXT.md); shared vocabulary is in [db/CONTEXT.md](../CONTEXT.md).

## Install

See the [top README](../../../README.md).

## Exports

### `@kestack/std-toolkit/memory`

| Export         | What it does                                                            |
| -------------- | ----------------------------------------------------------------------- |
| `Memory.layer` | A Layer that runs a StdTable on one new, empty table in process memory. |

## Usage

### Run a program in memory

A Memory table needs no setup and no config: provide its layer, and the program runs. Most tests in [the promises](../__tests__/promises/) start this way.

```ts
import { Effect, Schema, Stream } from 'effect';
import { StdTable } from '@kestack/std-toolkit/table';
import { Memory } from '@kestack/std-toolkit/memory';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
}).build();

const table = StdTable.define('board').primary('pk', 'sk').build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const board = StdTable.make(table, { tasks });
const memory = Memory.layer(board);

const program = Stream.runCollect(StdTable.scan(board));

const rows = await Effect.runPromise(program.pipe(Effect.provide(memory)));
```

- The program never names a database; the layer decides where it runs.
- Call `Memory.layer(board)` again for a fresh empty table.
