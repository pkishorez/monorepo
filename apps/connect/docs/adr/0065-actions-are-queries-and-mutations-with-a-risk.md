# Actions are queries and mutations, with a risk

> Replaces [ADR 0051](./0051-only-bot-calls-apps-and-asks-first.md) in
> part: `changes` and `confirm` on an action; and
> [ADR 0042](./0042-a-plugin-is-tables-actions-and-a-ui.md) in part:
> `Action.make`.

`changes` and `confirm` were two flags with one bad mix (`confirm` without
`changes`) and no way to say "this costs money, ask first, but it loses
nothing". A Chat needs to know, for every call, whether to run it, note it,
or hold it.

**Two kinds.** `Action.query(name, …)` only reads. `Action.mutation(name,
{ …, risk })` changes something, and `risk` is required:

| Risk      | For                               | In a Chat                    |
| --------- | --------------------------------- | ---------------------------- |
| `safe`    | a small edit, easy to undo        | runs at once, one quiet line |
| `warning` | one that spends time or money     | waits for a Card             |
| `danger`  | one that loses something for good | waits for a red Card         |

A query is given to the agent at once. `Action.stream` stays, for the UI
only.

**On the wire.** A query's MCP tool is `readOnlyHint: true`; a mutation's
is `readOnlyHint: false`, and `danger` adds `destructiveHint: true`. Every
tool carries `_meta['connect/risk']`. `plugin.json` gains `tools`, each
with its `risk`, and keeps writing `changes` (a mutation) and `confirm`
(`danger`) so an older CLI reads what it did. Cloud's one MCP gives a tool
from a Plugin built before this a risk from its hints: `danger` when
destructive, `safe` when read-only, `warning` otherwise, so it asks more
than needed, never less.

## Considered Options

- **Keep `changes` and add `cost`**: rejected. Three flags for one
  question.
- **Let the Plugin decide at call time**: rejected. The Door must know
  before the call, from the tool list alone.

## Consequences

- Every Plugin moved over; their Packages are rebuilt and released.
- A Plugin built with an older kit still works: its tools get a risk from
  their hints.
