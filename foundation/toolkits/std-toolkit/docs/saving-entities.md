# Saving entities

How one thing is written, found, and told to others. The whole surface is in
[db's words](../src/db/CONTEXT.md).

## Keys

A key is made from the value: the entity's name, then each key field, joined with
`#`. A `#` or `\` inside a field gets a `\` before it.

- A key field may sit deeper in the value, as `owner.teamId`. It must end at text
  or a number. A partition field must be there, and not `null`, in every branch of
  a union.
- A number becomes 16 hex digits whose order as text is its order as a number:
  the bits of the number, with the sign turned around, and every bit turned around
  when it is negative.
- When a field of an index is missing or `null`, the row is simply not in that
  index.
- `_u` may be part of an index. It comes from what is kept beside the value.

## When it changed

`_u` is a ULID: text that grows with time. Two in the same millisecond still grow,
which matters on Cloudflare, where the clock stands still while code runs. A
backend may use an ISO time instead. `uTime` reads both. A test can give its own
`Ulid`.

## Writing

A write reads the row, decides, and holds only while the row has the same `_u`.
When somebody else was first, it reads again, three times unless told otherwise.
So `check`, which judges the value, and `lastWriteWins`, which skips that
condition, cannot be used together.

A write that has reached the database is always told to listeners, even when the
code around it is interrupted.

`transact` reads what its operations need when it runs, not when they are made.
It writes one item per operation, in order, so its report lines up with what it
was given. If an operation refuses before anything is sent, no other condition has
been judged, and the report says so.

## Entities from another system

`put` takes an Entity in the form it arrived in and keeps its `_u` and `_d`. Keys
are made from the latest value. It is written only when it is newer than the
stored one. In a batch, an operation that is not newer checks that the stored row
has not moved, and writes nothing.

For a list, everything is read first, so one bad Entity writes nothing. When one
item is there twice, the newest wins. A list is written 100 at a time, each
hundred whole or not at all.

An Entity from a newer version of the app fails with `NewerVersion`. It is an old
reader, not bad data, so the caller can skip it and warn.
See [ADR 0008](../src/db/docs/adr/0008-put-stores-another-systems-entity-as-it-is.md).

## Who hears a change

A listener hears every entity told through the same Broadcaster, not only one
table's: an Entity does not say which table it is from. `sharedBroadcaster` also
tells every other tab of the same origin. Entities are plain data, so they cross
as they are.

## A table holds every entity

`StdTable.make` refuses an entity made for another table, one given twice, and one
it was not given. An entity can be defined after `make`, so a setup asks again. It
finds the table through the entities, so a copy of a table is checked too. See
[ADR 0009](../src/db/docs/adr/0009-define-make-bind.md).
