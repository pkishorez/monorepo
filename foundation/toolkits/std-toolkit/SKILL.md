---
name: std-toolkit
description: Keep data in a single-table design with @kestack/std-toolkit — define a StdTable and its entities once, use it on DynamoDB, SQLite, D1, Durable Objects, IndexedDB or memory, change a shape without losing rows, and move a whole table to a new version. Use when adding or changing a table, an entity, an index or a key; when setting a table up at start or at deploy; when a snapshot test fails or a setup is refused; and when writing or dropping a migration.
---

# std-toolkit

One table holds every kind of thing an app keeps. You describe it once, in
code, and run it on any database.

```
define the table   →   set it up      →   use it
db/table.ts            X.setup(...)       X.layer(...)
```

`X` is the database: `DynamoDB`, `SQLite`, `IDB`. All have the same three
functions: `database` opens it, `setup` prepares the table, `layer` runs your
program. `Memory` has only `layer`.

## Files

```
db/
  table.ts                    the table the app uses, always the latest
  table.snapshot.json         written by the test, committed
  table.test.ts
  user.ts                     one file per entity
  migrations/                 only once the table has a second version
    index.ts                  the list of steps
    v1/
      table.ts  user.ts       v1, copied as it shipped
      table.snapshot.json
      to-v2.ts                the step from v1 to v2
```

App code imports `db/table.ts` and nothing under `migrations/`.

## 1. Define

```ts
// db/user.ts
export const User = EntityESchema.make('User', 'userId', {
  teamId: Schema.String,
  name: Schema.String,
}).build();

// db/table.ts
const table = StdTable.define('app')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

export const App = StdTable.make(table, {
  users: table
    .entity(User)
    .primary({ pk: ['teamId'] })
    .index('GSI1', 'byName', { pk: ['name'] })
    .build(),
});
```

- `pk` says which rows are read together. The id is always the sort key.
- Name an index for what it is (`GSI1`), and a pattern for what it finds
  (`byName`). Several entities share one index.
- `App.entities.users` has `get`, `insert`, `getAndUpdate`, `delete` and
  `query`. `App.transact` saves several changes as one.

## 2. Test

```ts
it('keeps the table safe to ship', () =>
  expectTableShippable(App, './table.snapshot.json'));
```

`vitest -u` writes the file. It never accepts a change that would break
stored rows. A table that is only ever disposable needs no test.

## 3. Set up, then use

```ts
const database = NodeSQLite.database({ path: './app.db' });
const at = { database, tableName: 'app' };

yield * SQLite.setup(Migrations.make(App), { ...at, mode: 'persistent' });

program.pipe(Effect.provide(SQLite.layer(App, at)));
```

`tableName` is the table's name in the database, and always given. The name in
`StdTable.define` is the logical one, for people, errors and events.

Pick the mode for each place the table is kept:

- `persistent`: the only copy. Setup refuses what would lose rows.
- `disposable`: a copy that can be fetched again. Setup may empty it.

Run `setup` once, where no request waits on it:

| Where          | Open it with              | Run `setup`                                            |
| -------------- | ------------------------- | ------------------------------------------------------ |
| Node, Bun      | `NodeSQLite`, `BunSQLite` | when the process starts                                |
| Durable Object | `DurableObjectSQLite`     | in the constructor, inside `ctx.blockConcurrencyWhile` |
| Browser        | `IDB`, `OpfsSQLite`       | as the app starts, before the first read               |
| D1             | `D1SQLite` in the Worker  | at deploy: `D1.setup` from `/alchemy`                  |
| DynamoDB       | `DynamoDB.database`       | at deploy: `DynamoDB.setup` from `/alchemy`            |
| Tests          | `Memory.layer(App)`       | never                                                  |

```ts
// alchemy.run.ts
const { tableName } =
  yield *
  D1.setup('App', Migrations.make(App), {
    database,
    tableName: 'app',
    mode: 'persistent',
  });
```

The first argument is Alchemy's id. Give the Worker the `tableName` that comes
back, so it deploys only once the table is ready.

## 4. Change it

Find the change here and do the least it asks for:

| The change                                         | What you do                                         |
| -------------------------------------------------- | --------------------------------------------------- |
| A new entity                                       | Add it. Nothing runs.                               |
| A field added, renamed or removed                  | `evolve` the entity. Rows upgrade as they are read. |
| A new index or pattern                             | Add it. The next setup reindexes.                   |
| Another key for an index that is in use            | Add a new index beside it, and drop the old later.  |
| Another primary key; an entity split, merged, gone | A new version of the table (below).                 |
| Anything, on a table that is only disposable       | Change it. Setup empties the copy when it must.     |

```ts
// A field: append a version, never edit one that shipped.
EntityESchema.make('User', 'userId', {
  teamId: Schema.String,
  name: Schema.String,
})
  .evolve('v2', { email: Schema.NullOr(Schema.String) }, (v1) => ({
    ...v1,
    email: null,
  }))
  .build();
```

Then run the test with `-u` and commit the snapshot with the change.

## 5. A new version of the table

Only for what step 4 cannot do. Here, a team becomes an entity of its own.

1. **Copy** `table.ts`, its entities and `table.snapshot.json` into
   `migrations/v1/`. Do not touch them again.
2. **Change** `db/table.ts`: `StdTable.define('app', 'v2')`, and the entities.
   Every index of v1 stays declared. New ones may be added.
3. **Write the step**, `migrations/v1/to-v2.ts`:

   ```ts
   export default Migrations.step(AppV1, App, {
     users: ({ value }) => ({
       users: {
         userId: value.userId,
         teamId: slug(value.team),
         name: value.name,
       },
       teams: { teamId: slug(value.team), name: value.team },
     }),
     notes: 'keep',
     logs: 'drop',
   });
   ```

4. **List it**, in `migrations/index.ts`, and give the list to `setup` and to
   the test instead of `Migrations.make(App)`:

   ```ts
   export const migrations = Migrations.make(App, {
     v1: () => import('./v1/to-v2.ts'),
   });
   ```

5. **Test it**: `expectTableShippable(migrations, './table.snapshot.json')`
   with `-u` once, and `expectMigration(step, { given, expected })`.
6. **Stop the old release writing** before the new one migrates. This part is
   yours: a row saved by old code while rows move may be missed. Its
   subscriptions hear nothing of the new version either, so start it again.

In a step:

- A function gets one old row and gives back new ones by the new table's names:
  one, a list, or none. It may return an Effect that reads other old rows, by
  key, by a local index or with `StdTable.scan`, but not by a global index: in
  DynamoDB that may still miss rows. It never writes.
- Two old rows may make the same new row, with the same value. With another
  value it is an error.
- `'keep'` needs the same value in both versions. `'drop'` leaves rows behind.
- It must give the same rows when it runs again: no clock, no random ids.

### The next version

To go from v2 to v3, do the same again. v1's step stays as it is but for one
import:

```
migrations/
  v1/to-v2.ts     from ./table.ts     to ../v2/table.ts   ← was ../../table.ts
  v2/table.ts     v2, copied as it shipped
  v2/to-v3.ts     from ./table.ts     to ../../table.ts
```

```ts
Migrations.make(App, {
  v1: () => import('./v1/to-v2.ts'),
  v2: () => import('./v2/to-v3.ts'),
});
```

A database on v1 runs both steps, in order. One on v2 runs the last.

### Drop an old version

Once no database can be on v1, delete its folder and its line. One that still is
gets refused with `unsupported-version` and keeps its rows. A server has one
database, so you know. Devices do not tell you, so keep about the last five.

## What is stored

```
pk                 sk        _e
User#blue          u1        User              v1: as you wrote it
__v2#User#blue     u1        __v2#User         v2: beside it, never mixed
__snapshot         single    __snapshot        the shapes these rows were saved under
__migration        000001    __migration       each run: from, to, status, counts
```

The version is live once its run is `done`. That is one write, and the last. If a
row fails or the run stops, the old version is still live and whole: fix the
step and run setup again. The old version's rows go when the next migration
runs.

## When setup refuses

`SetupRefused.reason`:

- `breaking`: a shipped version was edited. Undo it, and `evolve` instead, or
  make a new version of the table.
- `unreadable`: the snapshot in the table does not read. An older std-toolkit
  wrote it, or its rows were changed by hand.
- `mode-change`: a persistent table never becomes disposable.
- `unsupported-version`: no step is left for the version this table is on.
- `newer-version`: a newer release already moved it. Ship that one.
- `already-running`: another migration is alive. One that died is taken over
  after a minute.
- `replaces-table`: only a new DynamoDB table could do it: another primary key
  name, local index, or physical name.

`MigrationFailed` names the step and the first ten rows that failed.

## At deploy

- Never change the id of a deployed DynamoDB table: under another one Alchemy
  makes a new table and deletes the old one with its rows.
- `DynamoDB.setup` gives back `{ table, tableName }`: Alchemy's table, and its
  name once the setup is done.
- `parts` says how many readers move a DynamoDB table at once, and is 1 unless
  you say more. Try one for each GB, up to 16.
- D1 is reached over Cloudflare's API: 1,200 requests in five minutes. Plan for
  that with a large table.
- A Durable Object must finish its constructor in about 30 seconds.
- Setup runs again only when the table, the steps' versions or the mode change.
  A Worker waits for it only when it uses the `tableName` it gives back.
