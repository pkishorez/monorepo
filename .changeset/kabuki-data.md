---
'@kestack/kabuki': patch
'@kestack/devtools-kabuki': patch
---

An Actor reads values from outside it does not own, as `data`, with no Messages to write: its Shape declares each entry's Schema and `initial`, its Build says how to read it, and the Runtime runs each read as a Worker of its own.

**Added**

- `data` in `Actor.define`: each entry's `schema`, and the value it holds before one is set, `initial`, `null` unless given.
- `data` in `build`: each entry's `args`, from the Instance's Model, State and Props, and `read`, a scoped Effect handed the args and `set`. The args' canonical JSON is the key a read runs for: a new key closes the old read and starts one for it, and a value set by a read that has stopped is dropped. A value is checked against its Schema as it is set; one that does not fit is a defect in the read.
- Each entry is read as a `DataEntry`, `{ status, value }`, worked out from the value kept and the key the args give now: `initial`, `changing` with the previous key's value, or `ready`. Updates, Workers' and Children's Conditions, `self.get`, Queries, Views, `useChild`, `try` and `until` all read `data`.
- A Data entry in the History: `{ to, data: { name, key, value }, from: { kind: 'data', instance, name }, at }`. Playing it keeps the value and the key and runs no Update; a value equal to the one kept for the same key makes none. Replay and Seek give every value and run no read, and `Snapshot.changes` shows each entry that changed.
- Reads in the Work report, `reads`, by entry name and key, and a failure of one with `kind: 'data'`. The Blueprint lists the reads at its top, `reads`, and their Schemas, `schemas.data`.
- `DataEntry`, `Held`, `Kept`, `MessageEntry`, `DataSetEntry`, `ReadStatus` and `BlueprintRead`, from `@kestack/kabuki/types`.
- DevTools shows a Data entry on the Timeline as `data <name>`, set by its entry's read.

**Changed**

- `DataOf` is `InstanceOf`, and holds the Instance's `data` beside its Model, State and Props. The type `Data` is `Held`.
- A History entry is a Message entry or a Data entry: read its Message after `'message' in entry`.
- A saved Snapshot says its `version`. One saved before, and a History starting from one, is refused when loaded.
