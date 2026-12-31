# The story of std-toolkit

std-toolkit has one job: look after an app's data. It saves the data in any
database, and still understands what was saved years ago.

## One wallet, from last year to today

Last year the app saved a wallet. A wallet had an id and a name, and no
currency:

```json
{ "_v": "v1", "id": "w1", "name": "Travel" }
```

Today every wallet has a currency. Here is what happens when somebody opens
the app:

1. **The server reads its table.** It does so through `db`. The table may be in
   DynamoDB or SQLite; the app's code is the same.
2. **Old data becomes today's data.** The saved wallet says `v1`. `eschema`
   knows every shape a wallet ever had, and the step from each one to the next.
   The step to `v2` adds a currency, so the app only ever sees a wallet with
   one. The row itself stays as it is until somebody saves it again.
3. **The wallet travels with its marks.** Beside its value go its version and
   when it last changed. So a phone that keeps a copy can ask only for what
   changed since, and can read a wallet it saved last year. That copy is
   [`@kestack/replica-toolkit`](../../replica-toolkit/README.md)'s job, not
   this package's.

And when the team changed what a wallet is, `snapshot` compared the new shape
with the one saved in the table. Adding `v2` was fine. Changing `v1` would have
been refused, because last year's wallets could no longer be read.

## The layers

```text
alchemy        creates the tables when you deploy
db             saves and reads data
snapshot       spots a change that would break saved data
eschema        describes data, and upgrades old versions
core           the words they all share
```

A layer uses only the layers below it:

- **core** knows nothing of the others. It says what is kept beside every saved
  thing: its kind, its version, when it changed, and whether it is deleted.
- **eschema** turns saved data into today's shape. It does not know where the
  data is kept, so it works the same everywhere.
- **snapshot** writes down every shape a table can hold, so it needs `eschema`.
  It never opens a database.
- **db** saves what `eschema` describes, and asks `snapshot` before it trusts a
  table it did not create just now.
- **alchemy** is a use of `db` that runs when you deploy. Nothing knows of it.

## Inside each layer

```text
alchemy
  d1, dynamodb   one table each, checked before it is touched
  migrations     removes what older releases deployed
db
  std-table      what a table is, whatever the database
    table        everything an app can do with one
    shared
      table-snapshot   checks a table against the code before it is used
      entity           reads and writes one kind of thing, and makes its keys
      definition       which entities a table holds, and their keys
      table-contract   the few calls every database must answer
  dynamodb, sqlite, idb, memory   answer those calls, each in its own way
  migrations     moves data out of older layouts
snapshot
  capture        reads a table's definition into one document
  diff           compares two documents
  renderer       says the difference in words
  shared         the document itself
eschema
  eschema        a shape of fields
  entity-eschema a shape of fields with an id
  value-eschema  a single value
  testing        tries every old version against today's code
  shared
    object       how fields are read, written and upgraded
    stored-type  what can be saved at all, and how to describe it
    model        what a shape is, its errors, and its steps between versions
core
```

`db` holds one table, whatever database is below it. `std-table` asks for a
handful of calls (get, write, query, scan) and each database answers them. The
promise an app relies on, such as "a batch is saved whole or not at all", is
kept in each one. How a database keeps it is told in that database's page:
[DynamoDB](../src/db/dynamodb/README.md), [SQLite](../src/db/sqlite/README.md),
[IndexedDB](../src/db/idb/README.md), [memory](../src/db/memory/README.md).

## The doors

A part uses only the parts below it. What is used from beside is a door, named
in [monoverse.json](../monoverse.json):

- **core**, **eschema**, **snapshot** and **db**: the layers above are built on
  them.
- **db/std-table**: every database builds on what a table is.
- **db/migrations**: every database sets a table up with it.

A folder named `shared` is a door too, for the parts beside it only.

There are two exceptions. `alchemy` imports the databases it deploys, such as
`db/dynamodb`, each through its own entry: through the front page of `db` it
would load every database. And `testing` runs a migration's step in memory.

### Front page and public entry

Each layer's `index.ts` is its front page: what the other layers may use. When
that is not what the package offers, a `public.ts` beside it says what the
package does offer, and `package.json` points there. `db` and `eschema` have
one, and so do the parts of `db` that are doors of the package themselves. So a name that only another layer needs never becomes public.

Code that loads Alchemy stays in `alchemy`, so an app that only reads and
writes never loads it.

## What must never change

This is saved in people's data. Change how it is written, and data that is
already there is lost or read wrongly:

- **The marks on a saved thing**: `_v`, its version; `_e`, its kind; `_u`, when
  it changed; `_d`, whether it is deleted.
- **How keys are made** (`entity/key`): the entity's name, then each key field,
  joined with `#`; a `#` or `\` inside a field gets a `\` before it; a number
  becomes 16 hex digits that sort like the number.
- **Names that start with `__`**: `__snapshot` and `__snapshot_version` are how a
  table remembers the shapes it holds, `__migration` which version it is on, and
  `__v2#` marks the rows of its second.
- **The snapshot's own text and hash**: tables and committed
  `*.snapshot.json` files hold both.
- **An ESchema version that has shipped**, the toolkit's own included. Add a new
  one instead.
- **The order of a setup**: create the table, migrate, check
  the snapshot, then change indexes. A refused change must leave the table as it
  was.

The tests hold most of these. The decisions are in [docs/adr](./adr/) and
[db's](../src/db/docs/adr/). How each part works, and why its steps go in their order, is in
[How a table checks itself](./how-a-table-checks-itself.md),
[How a migration runs](./how-a-migration-runs.md),
[What each database needs](./databases.md),
[Saving entities](./saving-entities.md) and
[Describing shapes](./describing-shapes.md).

## Where a change goes

| A change like this                                   | goes here                         |
| ---------------------------------------------------- | --------------------------------- |
| A wallet gets a new field                            | the app: add a version            |
| A new kind of shape, beside struct, entity and value | `eschema`                         |
| A field type that could not be saved can be now      | `eschema/shared/stored-type`      |
| A change that is safe is refused                     | `snapshot/diff`                   |
| Plainer words for a refused change                   | `snapshot/renderer`               |
| A new call on an entity, for every database          | `db/std-table/shared/entity`      |
| One database answers a query slowly                  | that database's `table`           |
| A new SQLite driver                                  | `db/sqlite/drivers`               |
| A new database                                       | a folder in `db`, beside the four |
| An app's rows have to change, key and all            | the app: a new table version      |
| Rows move to a new version in another way            | `db/migrations`                   |
| A deploy asks for more, or checks more               | `alchemy`                         |
| A word that more than one layer needs                | `core`                            |
