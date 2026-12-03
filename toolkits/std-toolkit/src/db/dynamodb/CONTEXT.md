# db/dynamodb — Ubiquitous Language

The DynamoDB adapter. Inherits the single-table topology — **partition key**, **sort key**, **item collection**, `IndexDefinition`, **StdTable**, **entity surface** — from [[db]]. This glossary defines only the DynamoDB-specific vocabulary. See the root `CONTEXT-MAP.md`.

## Language

**DynamoDB client**:
The table-independent, type-safe request interface to the complete DynamoDB API. It knows how to reach DynamoDB but has no **StdTable**, **DynamoDB binding**, **entity surface**, or ESchema semantics.
_Avoid_: Table client.

**DynamoDB binding**:
The result of `DynamoDB.bind` (`DynamoDBBinding`): a StdTable layer, its `setup`, and the physical table name. The physical name never defaults from the StdTable's logical name, and the [[db]] **Table mode** is required.
_Avoid_: Configured DynamoDB Table, DynamoDB adapter table, and `DynamoDB.make` (retired terms), Table client.

**DynamoDB table definition**:
The pure AWS `CreateTableInput` topology derived from a shared [[db]] **StdTable**, excluding client configuration and the physical table name. Infrastructure code can obtain it without a **DynamoDB binding**.
_Avoid_: Setup result, bound table definition.

**DynamoDB item**:
The adapter's **native item**: the physical representation of a **stored item**. The configured primary and secondary key attributes, `_e`, `_u`, `_d`, `_v`, and `data` are top-level DynamoDB attributes; `data` contains the encoded value. Secondary attributes retain the exact names declared by `IndexDefinition`.

**DynamoDB item schema**:
The adapter's **item schema**: one table-parameterized two-way Effect Schema between a **stored item** and a **DynamoDB item** (`itemSchema(table): Schema<NativeItem, StoredItem>`). Writes run the decode direction, reads the encode direction, and malformed items fail as parse errors. It performs no I/O.
_Avoid_: item codec, encodeItem/decodeItem pairs.

**Create-if-missing setup**:
`DynamoDB.createTable`, an adapter-native operation for DynamoDB Local and tests: `CreateTable` from the declared topology when the table is missing, then a wait until it is active. An existing table is left as it is. Deployed tables come from `DynamoDB.table` in `@kestack/std-toolkit/alchemy`, whose Alchemy table resource creates and reconciles every index. A DynamoDB table keeps its [[db]] **Stored snapshot** in its own items, like any adapter's; `DynamoDB.table` checks it at deploy, before Alchemy changes the table, and writes it after. A **DynamoDB binding**'s `setup` does the same at runtime for a table no deploy owns: it creates a missing table, refuses one whose keys differ from the code's, then checks and records the snapshot. `DynamoDB.describeTable` gives the check the live table's keys, or tells it there is no table yet; the check refuses against them what Alchemy would make by replacing the table, so a table with no snapshot and no Alchemy state is still guarded. DescribeTable lists local secondary indexes in an order of its own, so their declared order is guarded only by the stored snapshot and the check's own state. Nothing replaces or wipes a DynamoDB table: in either **Table mode**, a breaking change, or any index change other than adding a global secondary index (a new order of local secondary indexes included), is refused, since DynamoDB makes those only by replacing the table. The way past one is a new `DynamoDB.table` resource with its own id and table name; a new name under the same resource is refused, since Alchemy makes it by replacing the table.
_Avoid_: Create-only setup.

**Primary index**:
The main table index, defined by its **partition key** and **sort key**. Secondary indexes use the shared [[db]] **LSI** / **GSI** vocabulary.

**DynamoDB read consistency**:
Primary-index and LSI reads can be strongly consistent; GSI reads are always eventually consistent. This is a DynamoDB adapter constraint, not a guarantee of the shared [[db]] **StdTable surface**.

**IndexDerivation**:
The rules mapping an entity's fields onto **partition key** + **sort key** values for a given index.
_Avoid_: key mapping, key builder.

**Expression** (`exprCondition` / `exprFilter`):
The adapter's internal builders for DynamoDB expressions — a **condition** (predicate for conditional writes) and a **filter** (post-query predicate on results). `buildExpr` / `keyConditionExpr` compile them to DynamoDB expression strings and attribute maps. They are not exported; there are no expression updates.
_Avoid_: query builder (these are expression builders).

**ValidPaths**:
Type-safe dot/bracket paths into an entity (e.g. `user.email`, `tags[0]`) used by expressions.

**marshall** / **unmarshall**:
Conversion between JS values and DynamoDB `AttributeValue` format.
_Avoid_: serialize/deserialize (reserve those for eschema encode/decode).

**DynamoDBNativeError**:
The error for `DynamoDB.createTable` and `DynamoDB.deleteTable`. It names the operation (`setup` or `teardown`) and retains the original client failure in `cause`. Portable operations fail with [[db]] `DatabaseError`.

## Composition

The dependency direction is `door → table/setup → client + domain (attribute-value, expression, item-schema)`; `domain/` is pure. Portable operations depend only on the shared **StdTable contract**.

`DynamoDB.bind(stdTable, config)` owns client construction and exposes the binding's layer and setup. Callers supply an adapter config, not a constructed client. Config never mutates a StdTable; StdTable requirements use the logical name at the Effect boundary.

## TODO

- Encode binary `AttributeValue` inputs (`B` and `BS`) supplied as `Uint8Array` into Base64 strings before serializing DynamoDB JSON requests.
