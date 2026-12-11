# db — Ubiquitous Language

The home of the **StdTable**: the adapter-independent single-table abstraction. db defines the StdTable once — its definitions, entity semantics, and the **StdTable contract** — and each database **Adapter** ([[dynamodb]], [[sqlite]], idb) implements that contract directly. SQLite and IndexedDB mirror DynamoDB's topology, so the vocabulary is defined once here; each child context records only its own divergences. Adapters persist core [[core]] **Entities** whose `value` is validated by an eschema [[eschema]] schema. See the root `CONTEXT-MAP.md`.

## Language

**Single-table design**:
The pattern of storing many entity types in one physical table, distinguished by key structure rather than separate tables.
_Avoid_: multi-table, one-table-per-entity.

**StdTable**:
The adapter-independent single-table abstraction: a **Table definition** and every **Entity definition** it holds, made with `StdTable.make(table, { …entities })`. It is an interface in the architectural sense: it defines what a table is and what every adapter must implement to realize one. Its logical name is unique within an application and is the type-level and Effect runtime identity for its layer. It is the only thing with operations: one **Entity surface** per record key under `entities` (`App.entities.todos`, with no reserved entity names), plus `transact` and `subscribe`. Its `meta` holds topology (`logicalName`, `primary`, `localSecondaryIndexes`, `globalSecondaryIndexes`), `entities` (its internal snapshot entities first, then the app's), `snapshot` (captured from code), and `storedSnapshot` (read-only surfaces over the three internal entities). Infrequent table-wide operations live on the `StdTable` module: `StdTable.scan`, `StdTable.drift`, `StdTable.reindex`, `StdTable.dangerouslyRemoveAllItems`, `StdTable.snapshot`, and `StdTable.storedSnapshot`. `make` closes the set: it throws when an entity defined on the table is missing from the record, was defined on another table definition, or appears twice. `subscribe` returns a `Stream` of core [[core]] **Change Notice**s across every entity broadcasting through the same Broadcaster — untyped, since no single entity schema applies, and not narrowed to this table's own entities (Entity Meta carries no table identity). Entity- or value-scoped subscription belongs to the **Entity surface** instead.
_Avoid_: Table (bare, for the abstraction), EntityRegistry, EntityManager, store registry, portable table, `registeredEntities` (retired; use `meta.entities`).

**Table definition**:
The topology of a **StdTable**, built with `StdTable.define(name).primary(pk, sk).lsi(…).gsi(…).build()` (`TableDefinition`): the logical name, the primary index, and the secondary indexes. It has no operations. Its only methods are `entity` and `singleEntity`, which start an **Entity definition**.
_Avoid_: StdTable (for the definition alone), table builder, schema.

**Entity definition**:
The inert description of one entity, built on a **Table definition** with `table.entity(schema).primary(…).index(…).build()` or `table.singleEntity(schema).default(value)` (`KeyedEntityDefinition`, `SingleEntityDefinition`): its name, schema, key paths, and table definition. It has no operations; `StdTable.make` gives it an **Entity surface**. The table definition remembers its entities only so `make` and every **Adapter setup** can refuse a StdTable that leaves one out; nothing else reads that list.
_Avoid_: register, registration, registered entity, built entity (for the surface).

**StdTable contract**:
The minimal storage obligation every adapter fulfills to make a StdTable complete: item-level reads, conditional puts, **item checks**, queries, atomic writes, hard deletes, and query positions over **stored items** (`StdTableContract`). A read or query may ask to be strongly consistent (`consistent`); an adapter whose reads always are ignores it, and DynamoDB refuses it on a global secondary index. The kernel implements all StdTable surface semantics once, including generating Entity Meta `_u` with core `nextUlid` (a **Put** keeps the `_u` it is given instead); adapters only translate storage primitives, physical values, query positions, atomic writes, and adapter failures. Adapters store the supplied `_u` and do not generate versions.
_Avoid_: Table runtime, runtime, port, binding (a **Binding** is what provides the contract), adapter Entity service, duplicated portable implementation.

**StdTable service**:
The typed Effect service, identified by a StdTable's unique logical name, through which operations reach the contract implementation (`StdTableService`). Providing a **Binding**'s layer satisfies it; every used StdTable requires its own layer in one Effect runtime.
_Avoid_: binding (the **Binding** provides the service), attachment, global registration, object-identity lookup.

**Adapter**:
A database implementation of the **StdTable contract**: DynamoDB, SQLite, IDB, or Memory (brand-faithful casing). Each adapter may also expose **adapter-native operations** beyond the contract. One adapter never imports another.
_Avoid_: backend, engine, database plugin.

**Driver**:
A platform binding beneath the SQLite adapter (node, bun, better-sqlite3, durable-object, d1) implementing the `SQLiteDriver` interface. Drivers exist only where one adapter spans several runtimes; DynamoDB and IDB have none.
_Avoid_: database runtime, environment adapter.

**Adapter config**:
The adapter-specific information a **Binding** needs to reach a database and name one physical table in it, such as DynamoDB client settings, a SQLite driver and file, or an IndexedDB database name, with the physical name and the **Table mode** (`DynamoDBBindConfig`, `SQLiteConfig`, `IDBConfig`). Memory needs no adapter config. Adapter config is separate from the adapter-independent **StdTable**: one StdTable may be bound with several.
_Avoid_: Adapter configuration (long form), table definition, shared database configuration.

**Binding**:
The result of `<Adapter>.bind(stdTable, config)` — `SQLiteBinding`, `IDBBinding`, `DynamoDBBinding` — or the config-free `Memory.bind(stdTable)` result, `MemoryBinding`: one **StdTable** named onto one physical table. From one **Adapter config** it gives a typed `layer`, which reads and writes and never reads or checks the schema, and `setup`, an Effect value that runs **Adapter setup**, so deploy and use always agree on the physical name and mode. Binding connects to nothing. A Memory binding is one in-process table: every layer built from it shares its items.
_Avoid_: Adapter table and `<Adapter>.make` (retired terms), Configured adapter (retired term), instance, storage.

**Adapter setup**:
The step a **Binding**'s `setup` runs to prepare one physical table under its **Table mode**: it refuses a StdTable that leaves out an entity defined on its table, runs any **Migration**, compares the current table snapshot with the **Stored snapshot**, then refuses (a **Persistent table**) or wipes the whole table (a **Disposable table**) on a change that is not safe, applies the topology, and writes the items of the Stored snapshot that changed. The check itself is written once, over the **StdTable contract**; its options are the adapter's own, and IndexedDB's lets a disposable table reindex or wipe on a change that needs a backfill. It runs where nothing per request pays for it: at deploy inside an Alchemy resource (D1), at runtime start (SQLite files, IndexedDB on app open), or in a Durable Object's constructor. DynamoDB's creates a missing table and runs the check, but never wipes or re-keys a table; a deployed DynamoDB table runs the same check through `DynamoDB.table` at deploy, around Alchemy's own table resource. Memory's only checks the entities and takes no mode, since nothing outlives it. It is the only place the schema is enforced: a Binding's layer never reads or checks the **Stored snapshot**, so a request never pays for it.
_Avoid_: Automatic setup, layer initialization, verifySnapshot, Deploy guard (retired).

**Table mode**:
Whether one physical table is a **Persistent table** or a **Disposable table**, declared for each physical table rather than on the StdTable, since one StdTable may be persistent on a server and disposable in a browser. A disposable table may become persistent; a persistent table never becomes disposable, so that change is an error, and the only way past it is a new physical table name.
_Avoid_: Durability, retention, storage class.

**Persistent table**:
A physical table whose data must never be lost or stranded by a schema change. A breaking or unverifiable change to it is refused before it reaches the data, with no override, and a failed setup never wipes it. A change that needs a backfill passes with a warning, leaving the backfill to the user. Any adapter may hold one, the browser included.
_Avoid_: Durable table (collides with Durable Objects), server table, production table.

**Disposable table**:
A physical table whose data may be thrown away when a schema change is not safe, such as preferences or a local copy that can be fetched again. It is still stored; it is only disposable. A disposable table is not frozen by version history: its schemas may change freely.
_Avoid_: Ephemeral table (Memory's and Sync's "ephemeral" means never stored), cache table, semi-ephemeral.

**Stored snapshot**:
The table snapshot a physical table's data was last set up under, with its **Table mode**, kept in that table as three internal entities every StdTable holds before the app's own: `__snapshot` (one item: the topology, the mode, and the hash of the snapshot every item matches), `__snapshot_entity` (one item per entity) and `__snapshot_version` (one item per version of every ESchema the table reaches). It is the only baseline: setup and the deploy resources compare the current snapshot with it, so a device or object that skipped releases is compared from where its own data actually is, and nothing is lost with Alchemy state. When `__snapshot` holds the code's hash and mode, setup reads it alone and takes the table as unchanged; `hash` is non-null only when every item matches it, since the last write of a setup records it and any earlier write to `__snapshot` clears it. Setup writes its items in an order where a write stopped at any point still leaves one the next setup reads, and `__snapshot` last; entity and version items with no `__snapshot` are still a baseline, under the code's topology, with data taken as persistent. It is read strongly consistently. An app reads it, and cannot write it: every StdTable's `meta.storedSnapshot` holds read-only surfaces over the three entities (`snapshot.get`, and `get` and `query` on `entity` and `version`), and `StdTable.storedSnapshot(table)` joins them into the table snapshot, its mode and its declared local index order, or `null` when no `__snapshot` is stored. The join lives in `table-snapshot`, beside setup's, since the StdTable sits below it. Entity names starting `__` are reserved for these entities; table-wide reads and change notices skip them, and `StdTable.dangerouslyRemoveAllItems` keeps them. A change to their own format is a new version of their ESchema, not a **Migration**.
_Avoid_: Stored contract and Deployed contract (retired terms), contract table, baseline item, schema version row.

**Migration**:
Code in `src/migrations/` that moves data from a layout std-toolkit no longer writes to the one it does, one folder per release, named after it, importing nothing that may change. Adapter setup and the Alchemy providers call migrations only through fixed entry points (`Migrations.sqlite`, `Migrations.idb`, and `AlchemyMigrations`, kept apart so a runtime bundle never loads Alchemy), which do nothing when none is registered. Deleting one is deleting its folder and its lines in those entry points. Not to be confused with a **Read migration**, which upgrades one value as it is read.
_Avoid_: Schema migration (that is eschema's), upgrade script.

**Stored item**:
The portable database form of an **Entity** as it crosses the **StdTable contract**: derived pk/sk, the entity metadata, the eschema **encoded form** of the value, and derived secondary-index keys (`StoredItem`, with `StoredKey` for a key pair alone). Everything is in encoded form before an adapter sees it, and its flat layout mirrors the physical row so adapters translate native value representations, not structure.
_Avoid_: SerializedItem, EncodedItem, row (for the portable form), indexes keyed by slot name.

**Native item**:
An adapter's concrete physical shape for one row — a DynamoDB attribute-value record, a SQLite row, or an IndexedDB stored object. Each adapter's **item schema** converts a **stored item** to and from this native representation.
_Avoid_: Decoded item, DecodedItem, WireItem, raw row.

**Item schema**:
The single two-way Effect Schema each adapter defines between a **stored item** and a **native item**, constructed per table definition. Writes convert to the native representation and reads convert back to the stored representation; malformed rows fail as parse errors, not thrown strings.
_Avoid_: item codec, encodeItem/decodeItem pairs, manual shape checks.

**Conditional put**:
The one write shape in the **StdTable contract**: a full **stored item**, optionally guarded by an **item condition**. Adapters never merge — they only put whole items.
_Avoid_: WriteRequest, partial update (at the contract), upsert.

**Item condition**:
The single assertion vocabulary about one item, shared by a **conditional put** and a **check op** (`ItemCondition`): `not-exists`, `exists`, or `updated` — a match on a known `_u`. Existence is physical, so a tombstoned item exists. Conditions never inspect `data`: an adapter-independent predicate over domain values would mean DynamoDB condition expressions on one side and in-process JavaScript comparison on the other, and the two disagree on missing attributes and coercion. `_u` is the portable predicate — it asserts that nothing has moved since the read that captured it. The database evaluates an item condition; an **entity invariant** is the in-process counterpart over domain values.
_Avoid_: PutCondition (retired term), CheckCondition, predicate, filter expression.

**Topology compatibility baseline**:
The DynamoDB-compatible structural limits enforced by every **StdTable**, so each logical definition can be implemented by DynamoDB, SQLite, IndexedDB, or Memory. Limits that depend on physical runtime state remain adapter-specific checks.
_Avoid_: Adapter-unbounded topology.

**Partition key (pk)**:
The distribution key. All rows sharing a pk value live together as one **item collection**.
_Avoid_: hash key (within this context use **partition key**). Note: unrelated to sync's **Partition** lifecycle concept — see the root map's collision note.

**Item collection**:
The set of rows sharing one **partition key** value — i.e. a single **partition** in the storage sense. The unit a query over a pk returns.
_Avoid_: partition (prefer **item collection** when naming the row set; reserve "partition" for the concept).

**Sort key (sk)**:
The ordering key within an **item collection**. Enables range queries (`<`, `<=`, `>`, `>=`, `=`, `between`, `beginsWith`) over a partition.
_Avoid_: range key (within this context use **sort key**).

**IndexDefinition**:
The explicit structure naming the pk and sk attributes or columns for an index. The toolkit does not derive these names from the index slot name.

**LSI** / **GSI**:
A **Local Secondary Index** shares the primary index's partition key and declares a different sort key; a **Global Secondary Index** declares an independent partition key and sort key. Their names identify generic physical index slots such as `LSI1` and `GSI1`, not application-specific access patterns.
_Avoid_: Local index, global index, mobile secondary index.

**Read consistency**:
The visibility guarantee supplied by an **Adapter**. The shared LSI/GSI topology does not make all adapters equally consistent; applications that require immediate secondary-index visibility must select an adapter that provides it.
_Avoid_: Portable consistency guarantee.

**Access pattern**:
An entity-scoped, application-specific query route such as `byEmail`, mapped onto a generic **LSI** or **GSI** slot.
_Avoid_: Physical index name, index slot.

**Index component**:
A **key path** used to derive a physical key for an **access pattern**. Composite components use a collision-safe encoding.
_Avoid_: String-coerced field, delimiter-joined key.

**Key path**:
A dotted path into an eschema **value** (`boardId`, `owner.userId`) that ends at a string or number. It reads the value application code sees, never the **encoded form**, and it never passes through an array. A path that exists in only some branches of a union makes a sparse index: a row whose branch lacks it is not in that index.
_Avoid_: Key function, computed key, derived field.

**Entity surface**:
The per-entity CRUD surface a **StdTable** gives each **Entity definition** in its record, reached only through `entities` (`App.entities.todos`; `KeyedEntity`, `SingleEntity`). Direct operations stay flat on the surface (`get`, `insert`, `put`, `getAndUpdate`, `delete`, `restore`, `query`, `subscribe` for keyed entities; `get`, `set`, `getAndUpdate`, `reset`, `subscribe` for single entities), transaction ops live under `.tx`, destructive keyed-entity operations live under `.danger`, and entity metadata lives under `.meta`. It accepts and returns eschema **values** only — inserts, updates, keys, query operands, and results — and returns **Entities**; conversion to and from the encoded form happens before and after the **StdTable contract**. A **Binding**'s layer supplies its contract implementation without changing this surface. Every operation on it returns a `TableEffect` — an Effect that can fail with `DatabaseError` and runs only once its StdTable's layer is provided. It also exposes `subscribe`, returning a `Stream` of core [[core]] **Change Notice**s for this entity, optionally narrowed by an exact-match `value` filter typed to this entity's schema (an omitted filter widens to every change on the entity).
_Avoid_: Entity service (retired term), adapter-specific Entity wrappers, PortableKeyedEntity.

**Read migration**:
The in-memory conversion of an older **stored item** into the **value** during a get or query. It never rewrites storage; only a later explicit write persists the latest encoded version.
_Avoid_: Read repair, automatic migration write-back.

**Table scan**:
A portable, table-wide walk of every Entity item (`StdTable.scan(App)`), returning raw **stored item**s across every entity type intermixed — untyped, for the same reason `subscribe()` is. The internal entities that hold the table's own snapshot (names starting `__`, ADR 0020) are excluded. Accepts a `parallelism` hint that each **adapter** honors as best it can; DynamoDB runs real segmented scans, the others answer sequentially.
_Avoid_: Full table read, dump.

**Drift**:
The mismatch between a stored **stored item**'s secondary-index keys and what the current **Entity definition** would derive for the same **value** (`StdTable.drift(App, item)`). A difference confined to `_v` or the encoded payload, with keys unchanged, is not Drift, since it already self-heals through **Read migration**. A primary partition-key or sort-key difference violates **Entity key immutability** and fails with `PrimaryKeyDrift`; it is never returned as repairable Drift. Detected only for keyed entities; a **SingleEntity** has no secondary indexes to drift.
_Avoid_: Backfill need, staleness, migration debt.

**Reindex**:
The guarded, silent rewrite of one item's physical representation to the form `drift` reported (`StdTable.reindex(App, currentForm)`). It preserves the exact `_u` it read rather than minting a new one, and fires no Change Notice. The rewrite updates secondary-index keys and can also persist the latest equivalent encoded payload produced by **Read migration**. This is safe under the same `_u` because the **value** did not change. A conflict (the real `_u` moved since it was read) fails with `ReindexConflict`; the operation never retries, leaving that to the caller.
_Avoid_: Repair write, silent update, backfill write.

**Entity key**:
The logical identity accepted by a keyed **entity surface**: the entity's primary partition components plus its ESchema id field. It is derived into the physical partition and sort keys internally rather than exposing those physical values to callers.
_Avoid_: Physical key, encoded key, pk/sk pair.

**Entity key immutability**:
Fields composing an **entity key** cannot change during an update. Moving a value to a different identity is an explicit delete followed by an insert.

**Portable value**:
A JSON-compatible value in eschema **encoded form**, accepted by every adapter: null, boolean, number, string, arrays, and objects composed from the same values. Adapter-native value types are outside the **StdTable surface**.
_Avoid_: Structured-clone value, DynamoDB-native value.

**StdTable surface**:
The adapter-independent storage API whose operations have equivalent observable semantics across every supported database. Adapter-native capabilities are extensions outside it. "Portable" remains the adjective for the property — portable operations, portable values — while StdTable names the thing.
_Avoid_: Portable surface (retired term), common API, compatible signatures.

**Tombstone visibility**:
StdTable `get` and `query` operations return tombstoned Entities by default, including the `_d` field in **Entity Meta**, because deletion is sync data. Callers must set `excludeDeleted` to hide them.
_Avoid_: Hidden tombstones, includeDeleted.

**Hard deletion**:
The portable, irreversible removal of one Entity or all items for an **entity surface**. `danger.hardDelete`, `danger.removeAllItems`, and `StdTable.dangerouslyRemoveAllItems` require the explicit `I KNOW WHAT I AM DOING` confirmation; normal `delete` writes a tombstone. `StdTable.dangerouslyRemoveAllItems` keeps the internal entities' items, since they describe the physical table, not its rows.
_Avoid_: Delete (use for tombstoning).

**Adapter-native operation**:
An adapter-specific function outside the **StdTable surface**. Only table provisioning and inspection remain: `SQLite.setUpFromSnapshot`, `IDB.database`, `IDB.databases` and `IDB.under`, and `DynamoDB.createTable`, `deleteTable`, `describeTable` and `getTableDefinition`. No adapter offers native reads or writes; every read and write goes through the **StdTable surface**, which is the only place values are encoded and decoded. Code that uses one requires that adapter and cannot be moved unchanged to another database.
_Avoid_: Portable extension, enhanced common operation.

**DatabaseError**:
The outer tagged error for the **StdTable surface**. Its typed `reason` identifies the precise database failure, while an optional `cause` retains adapter-specific diagnostic information; it is one member of the core [[core]] `StdToolkitError` union.
_Avoid_: Flat adapter error union, database error base class.

**OperationFailed**:
The `DatabaseError` reason for an unexpected adapter failure. It identifies the operation that failed and retains the adapter failure as its `cause`; expected outcomes such as `ItemAlreadyExists` and `ConditionFailed` remain distinct reasons.
_Avoid_: GetFailed, QueryFailed, InsertFailed, adapter operation error unions.

**QueryPage**:
The adapter-independent output of an **access pattern** query: the returned Entities and a `hasMore` flag. The limit defaults to 100 and counts Entities after requested exclusions; `hasMore: true` guarantees the page is non-empty, so the next page is always reachable via **query resumption**.
_Avoid_: QueryResult (retired term), continuation (retired term), queryStream (excluded until its portable behavior is designed).

**Query resumption**:
Continuing a query by passing the last returned Entity as the `after` option of the same query. The kernel derives the exact storage position — primary key plus, for secondary-index queries, the index sort key as the tie-break — and hands adapters a typed `startAfter` position (`QueryPosition`); there is no opaque token and no adapter cursor state. Resuming a different query with an unrelated Entity is not an error; it acts as a range start.
_Avoid_: Query continuation (retired term), ExclusiveStartKey, LastEvaluatedKey, cursor, opaque pagination token.

**Sort-key condition**:
The single `=`, `<`, `<=`, `>`, `>=`, `between`, or `beginsWith` condition in an **access pattern** query. Its operand is the semantic value from which the physical **sort key** is derived; `null` on an ordered comparison means unbounded in that operator's direction. `<` and `<=` return descending results; all other conditions return ascending results.
_Avoid_: Cursor, pagination token, per-field comparison.

**Get-and-update**:
The portable read-modify-write on an **entity surface** (`getAndUpdate` / `tx.update`): read the current entity, derive a partial from it, and write the merged record back guarded on the `_u` that was read. The update is a partial or a `current => partial` callback — never one returning `null`, which is not a vetoing vocabulary; a rule that declines the write is an **entity invariant**, passed as the `check` option. `check` and `lastWriteWins` are mutually exclusive and the types enforce it: an invariant judges the value **transact** read, and only the `_u` **item condition** still holds that value at the moment of the write. `getAndUpdate` performs its own read and retries; `tx.update` performs no read, and the read happens inside **transact**.
_Avoid_: getUpdate, modify, RMW (spell out **get-and-update**), null veto.

**Get-and-check**:
The keyed-entity **check op** carrying an **entity invariant** (`tx.check`): at commit time **transact** reads the current, non-tombstoned entity, applies the invariant to its domain value, and guards that value's `_u`. Building the op reads nothing. An absent or tombstoned entity is `NoItemToCheck`, while a refused value is `CheckRefused`.
_Avoid_: getAndAssert, single-entity get-and-check.

**Put**:
The keyed **entity surface** write that stores an **Entity** from another system as it is (`put` / `tx.put`), such as a local copy of a backend's rows. It takes the Entity in encoded form and reads it through the **entity schema**: an older **version** migrates, a newer one fails with `NewerVersion`, a bad one with `DecodeFailed`. It keeps the given `_u` and `_d` and never mints a `_u`. Newer `_u` wins: when the stored item's `_u` is the same or newer, the put is skipped, not failed; otherwise the whole item is inserted or replaced, guarded on the item it read. The value is stored in the latest version. `put` also takes an array, written in atomic chunks of 100. A `tx.put` that is not newer writes a **check op**'s assertion in its place and yields `null` in **transact**. See ADR 0008.
_Avoid_: upsert, import, sync write, merge.

**Entity invariant**:
A caller-supplied predicate over an **entity**'s **value**, evaluated in process by **transact** against the value it reads at commit time (`check`). It rides on a writing **transact op** — `tx.update`, `tx.delete`, `tx.restore` — or stands alone as `tx.check`. It exists because the **duplicate transaction target** rule forbids a separate **check op** on an item the batch writes, so a rule about an item you are writing has nowhere else to live. Unlike an **item condition** it never reaches the database and is never portable to a DynamoDB condition expression; that is the point — arbitrary JavaScript stays in JavaScript. A refused invariant fails the batch before anything is submitted.
_Avoid_: condition, predicate, guard, business rule, check condition.

**Transact op**:
A statement of intent, produced by an **entity surface**'s `.tx` namespace ahead of any transaction (`TransactOp`) — `tx.insert`, `tx.put`, `tx.update`, `tx.delete`, `tx.restore`, or a **check op**. An op reads nothing: it validates what the caller supplied and writes it in encoded form, and nothing more. Every op answers one uniform request — given the item **transact** read and the commit `_u`, produce the write — which the **entity surface** fulfils through a single match over the op kinds, so **transact** never branches on what an op is. A writing op always produces exactly one write, even when it rewrites a value that already holds (a **Put** that is not newer asserts the `_u` it read instead): one write per op is what keeps a batch atomic and keeps a **transact outcome** aligned with the op at its position. Holding an op is therefore free of staleness — the interval between building an op and committing it does not widen the window an **item condition** must survive.
_Avoid_: PortableTransactionOp, deferred write (a check op writes nothing), prepared op.

**Check op**:
The non-writing **transact op** kind: an assertion about one item that must hold for the batch to commit, expressed in the same vocabulary as a **conditional put** — the item is unchanged since a known `_u`, exists, or does not exist. It contributes nothing to write and yields `null` in the **transact** result at its position, so results stay positionally aligned with the ops given. Entity surfaces build them from an entity or key alone — `tx.unchanged`, `tx.exists`, `tx.notExists` — or from an **entity invariant** over a value **transact** reads at commit time (`tx.check`); a single entity offers `tx.unchanged` only.
_Avoid_: ConditionCheck (in the StdTable surface), assertion, precondition, guard op.

**Reset (single entity)**:
Single entities are never deleted — `reset()` writes the default value back as a real record, so `get` and broadcasts agree on the same `_u`.
_Avoid_: delete (retired single-entity term).

**Transact**:
The **StdTable**'s atomic application of at most 100 **transact ops** — all apply or none do. Transact owns every read the batch needs: it validates the ops, reads the current items consistently and concurrently under a bounded number in flight, asks each op for its write, and submits them. The same read-apply-write story runs at arity one behind `insert`, `getAndUpdate`, `delete`, and `restore`, which differ from transact only in sending one **conditional put** instead of a batch — the validation, encoded-form conversion, merging, and **entity invariant** work is one implementation shared by both. A batch may be **check ops** only, asserting a set of facts together without writing. The shared limit follows the DynamoDB compatibility baseline and is enforced by every adapter before writing. Transact never retries — a caller reads the **transact outcome** statuses and decides. Change broadcasts fire only after a successful commit, and always after one: an interruption between the commit and its broadcast waits for the broadcast, so no listener misses a write the database kept. This is the only transaction vocabulary in the kernel; adapters do not expose interactive (read-inside) transactions.
_Avoid_: transaction(effect) (retired sqlite term), interactive transaction.

**Foreign transact op**:
A **transact op** submitted to a different **StdTable** from the one whose **entity surface** produced it. The batch is rejected before writing.

**Duplicate transaction target**:
Two or more **transact ops** in one batch that address the same **partition key** and **sort key**, including a **check op** on an item another op writes. The batch is rejected before writing. The guard is a portability guarantee rather than a correctness one: DynamoDB rejects a repeated target outright while the other adapters would apply both silently, so without it the same program would commit on three adapters and fail on one. Guard an item you write through that write's own **item condition**.

**Transact outcome**:
The per-operation account a failed **transact** returns (`TransactFailed`, carrying one `TransactOutcome` per submitted op, in order): the entity, its key, the operation kind, the op itself, and a status of `passed`, `stale`, `refused`, `missing`, or `not-evaluated`. No status is ever "success" — a failed transact writes nothing, and `passed` means only that an op's condition held. The three failure statuses each imply a different caller action: `stale` (the `_u` moved) may succeed on a retry, `refused` (an **entity invariant** said no) never will, and `missing` (`NoItemToUpdate`, `NoItemToCheck`, `ItemAlreadyExists`) says the keys are wrong. `not-evaluated` is a real divergence rather than a gap: DynamoDB evaluates every item and may report several failures at once, while SQLite, IDB, and Memory stop at the first, so everything after it was never checked. When an op refuses before the batch is submitted, every other op is `not-evaluated`, those before it included: their **item conditions** are only checked on submission. `ConditionFailed` remains the reason for single-item writes, where one condition needs no report.
_Avoid_: success/ok status, generic `failed` status, failing index, cancellation reasons (adapter term).

**Parity story**:
An executable story whose proof runs one program against every **Adapter** through the parity harness and asserts identical results. Parity stories prove the **StdTable surface**; they never showcase a single adapter.
_Avoid_: cross-adapter test, shared story.

**Adapter-native story**:
An executable story that showcases one **Adapter**'s native capability — an **adapter-native operation**, or behavior only that database exhibits, such as IndexedDB's auto-versioned setup or the SQLite driver seam. Its answer must state why the capability is not portable; a capability every adapter could honor belongs in the **StdTable surface** and a **parity story** instead.
_Avoid_: adapter-specific story, divergence test.
