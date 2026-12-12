# The story of std-toolkit

std-toolkit has one job: look after an app's data. It saves the data in any
database, still understands what was saved years ago, and keeps a fresh copy
on each device.

## One wallet, from last year to today

Last year the app saved a wallet. A wallet had an id and a name, and no
currency:

```json
{ "_v": "v1", "id": "w1", "name": "Travel" }
```

Today every wallet has a currency. Here is what happens when somebody opens
the app:

1. **The phone's copy answers first.** `replica` keeps a copy of the wallets on
   the phone. The screen reads that copy, so the wallet shows at once, even
   with no network.
2. **Old data becomes today's data.** The saved wallet says `v1`. `eschema`
   knows every shape a wallet ever had, and the step from each one to the next.
   The step to `v2` adds a currency, so the app only ever sees a wallet with
   one. The row itself stays as it is until somebody saves it again.
3. **The server is asked what is new.** It reads its own table through `db`.
   That table may be in DynamoDB or SQLite; the app's code is the same.
4. **The answer goes into the copy, and the screen follows.** The next time the
   app opens, it starts from there.

And when the team changed what a wallet is, `snapshot` compared the new shape
with the one saved in the table. Adding `v2` was fine. Changing `v1` would have
been refused, because last year's wallets could no longer be read.

## The layers

```text
replica        keeps a copy on the device, for Kabuki apps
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
- **alchemy** and **replica** are two uses of `db`. One runs when you deploy,
  the other on the device. Neither knows of the other.

## Inside each layer

```text
replica
  engine         answers a screen, and keeps the copy fresh
  store          keeps the copy: IndexedDB, SQLite or memory
  shared         what a Replica is, how it fetches, what a Store can do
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
- **db/migrations**: SQLite and IndexedDB move older layouts while they set up a
  table.

A folder named `shared` is a door too, for the parts beside it only.

There is one exception. `replica` and `alchemy` each import the one database
they need, such as `db/idb`. Through the front page of `db` they would load
every database into every app.

### Front page and public entry

Each layer's `index.ts` is its front page: what the other layers may use. When
that is not what the package offers, a `public.ts` beside it says what the
package does offer, and `package.json` points there. `db` and `eschema` have
one. So a name that only another layer needs never becomes public.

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
- **Names that start with `__`**: `__snapshot`, `__snapshot_entity` and
  `__snapshot_version` are how a table remembers the shapes it holds.
- **The snapshot's own text and hash**: tables and committed
  `*.snapshot.json` files hold both.
- **An ESchema version that has shipped**, the toolkit's own included. Add a new
  one instead.
- **The order of a setup**: create the table, run the migrations, check the
  snapshot, then change indexes. A refused change must leave the table as it
  was.
- **The names of a Replica's tables, indexes and cursors** on each device.
- **A migration that has shipped.** It copies what it needs of the old layout,
  and follows no later change.

The tests hold most of these. The decisions are in [docs/adr](./adr/),
[db's](../src/db/docs/adr/) and [replica's](../src/replica/docs/adr/). How each
part works, and why its steps go in their order, is in
[How a table checks itself](./how-a-table-checks-itself.md),
[What each database needs](./databases.md), [Saving entities](./saving-entities.md),
[Describing shapes](./describing-shapes.md) and
[Inside Replica](./inside-replica.md).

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
| The way data is laid out has to change               | `db/migrations`, one folder       |
| A deploy asks for more, or checks more               | `alchemy`                         |
| Another way to fetch changes                         | `replica/shared/strategy`         |
| The copy is kept somewhere new                       | `replica/store`                   |
| A word that more than one layer needs                | `core`                            |
