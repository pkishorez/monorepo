# @kestack/std-toolkit/db/memory

Dependency-free, ephemeral in-memory adapter that implements the full StdTable contract in any JavaScript runtime.

## Big picture

Memory has no config, mode, or platform driver, and its `setup` only checks that the StdTable holds every entity: nothing outlives the table, so there is no snapshot to keep or check. Each `Memory.bind` call creates one isolated empty table; every layer built from that binding shares its state, and all state is gone when the binding is unreachable. Reads are strongly consistent and writes are atomic, so it is the default for tests, stories, and the sync instance's Sync Store. Divergences are in [CONTEXT.md](CONTEXT.md); shared vocabulary is in [db/CONTEXT.md](../CONTEXT.md).

## Install

See the [top README](../../../README.md).

## Exports

### `@kestack/std-toolkit/db/memory`

| Export        | What it does                                                                  |
| ------------- | ----------------------------------------------------------------------------- |
| `Memory.bind` | Binds a StdTable to one table in process memory; returns `layer` and `setup`. |

## Usage

### Run a program in memory

A Memory table needs no setup and no config: bind it, provide its layer, and the program runs. Every test in [the promises](../__tests__/promises/) starts this way.

```ts
import { Effect, Schema, Stream } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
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
const memory = Memory.bind(board);

const program = Stream.runCollect(StdTable.scan(board));

const rows = await Effect.runPromise(
  program.pipe(Effect.provide(memory.layer)),
);
```

- The program never names a database; the layer decides where it runs.
- Call `Memory.bind(board)` again for a fresh empty table.
