---
'@kestack/kabuki': patch
---

`Story`, from `@kestack/kabuki/fake`, tests one Actor's logic alone, pure, in the shape of Effect UI's `Story`.

- `Story.make(Actor, { input, props })` mounts the Actor as its parent would and gives a cursor: `send`, `resolve` what a running Worker, named by its key for an `each`, or Command reports, `props`, `childEmit` for a Child, `expectRunning`, `emitted`. No Worker or Command runs. When the test ends, an Emit not acknowledged, or a Command neither resolved nor acknowledged, fails it. `Story.start` is the same cursor with no end check.
- `Story.check` runs generated Stories, checking an `invariant` and each `transition`, and shrinks a failing one into Story steps.
- `Story.explore` tries every Story up to a `depth`, breadth first, and throws the shortest failing one as Story steps. With no `messages`, it sends every Message in the Shape. It returns `{ states, closed }`, and throws when more than `states` records are reached.
- `Story.check` runs on an Actor with no Messages: it makes only the moves there are, Props, Workers and Commands, and with none it checks the `invariant` on the mount.
- A function given for `workers` or `commands` is typed by the Actor's Messages, so `(key) => [{ _tag: 'Removed', … }]` needs no `as const`.
