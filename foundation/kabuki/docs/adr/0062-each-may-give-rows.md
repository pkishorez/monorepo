# `each` may give rows

Amends [ADR 0034](0034-a-child-is-written-as-a-worker-is.md). An `each` Child named its keys alone, so one drawn from a list of records looked its record up by key, once for `input` and again for `props` after every Update. Written with `find`, as our own demos were, that is a pass over the list per row: an Update of the parent took 2.3 ms for 1,000 rows and 185 for 10,000, against 0.4 and 4 with the row at hand. Now `each` may give the rows, beside a `key` for each:

```ts
rows: Actor.child(RowLive, {
  each: ({ model }) => model.rows,
  key: (row) => row.id,
  input: ({ row }) => ({ text: row.text }),
  props: ({ model, row }) => ({ selected: row.id === model.picked }),
}),
```

`input` and `props` are given the parent's data as before, and `row` with it. `each` giving keys alone stays as it is.

## Considered Options

- **The row as a third argument**: rejected. Each argument more is one more place to know by heart; the key stays second only for what is written with keys.
- **`props` of the row alone, not called again while the row is the same object**: rejected. Props often take something from the rest of the Model, such as which row is picked, and would go stale without a word.
- **Watching what `props` reads, to skip it by itself**: rejected. It is hidden, and costs its own bookkeeping per row.
- **Rows for a Worker's `each` too**: not taken. A Worker reads the Model as it is when it runs, through `self`, and none here needs it.

## Consequences

- `props` is worked out again for every row after every Update of the parent, so a Model change always reaches it. Equal Props still leave the Child alone.
- The rows are in no Snapshot. A parent remembers only the last list `each` gave: while it gives that same list, their keys are not read again.
- `emits` is given the key and not the row, which may have changed since.
