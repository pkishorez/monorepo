# An Actor reads top to bottom

Status: accepted.

An Actor used to be split by kind of code: `actor.tsx` only wired the parts
together, and `logic/` held `updates.ts`, `workers.ts`, `commands.ts`,
`operations.ts` and a `shared/` door with the Shape and the selectors. To
learn what Connect's Server does, a reader opened eight files in three
folders, and `actor.ts` told them nothing. Handlers shared between States
were spread into blocks (`...toldCloud`), so a State's block did not say
which Messages it handled.

Now an Actor is read in two files:

- `shape.ts`: what it is. `Actor.define`, its Schemas and the types other
  files name.
- `actor.tsx`: everything it does, inline in `build`. That is `init`,
  every Update, when each Worker runs, its Children, and its View.

Two parts stay outside, each for a reason the code gives:

- `effects.ts` holds the Effects that Workers, Commands and Operations run.
  They are long and talk to Services, and the logic reads without them.
- `shared/` holds pure reads that a second file uses, such as `view/`, a
  Child or `effects.ts`.

`shape.ts` stays its own file, because `view/`, `capabilities/` and
`effects.ts` name its types and `actor.tsx` imports them. Monoverse counts a
type-only import, so a Shape inside `actor.tsx` would close a cycle.

Each Message is written once, where it acts. One that does the same in
every State is in the top-level `on`. Any other is written out in full in
each State that handles it, never spread from a shared set. When the same
handlers repeat across States, the States are probably one State, and the
model should change.

The rules are in the `kabuki-guidelines` skill.
