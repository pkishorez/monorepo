# Evolving a schema, step by step

Seven small programs, in order. Each one is a file you can run, such as
`node docs/evolving-lessons/1-first-schema.ts`, once the package is built. What
evolving is for, and every rule, is in [Evolving Schema](./evolving-schema.md).

The idea in one paragraph: a schema is a list of versions, from `v1` to the
latest. Writing always uses the latest and stamps it as `_v`. Reading looks at
`_v`, finds that version, and takes each step from there to the latest.

## 1. A first schema

[1-first-schema.ts](./evolving-lessons/1-first-schema.ts)

`make` takes a name and fields, and `build` finishes it. The first version is
always `v1`. What is stored has one thing more than what the code holds:

```js
{ name: 'Alice', email: 'alice@example.com', _v: 'v1' }
```

## 2. A new field

[2-a-new-field.ts](./evolving-lessons/2-a-new-field.ts)

`evolve` takes only what changed, and a function that makes the new shape from the
one just before it. The steps run one after the other, so a row saved at `v1`
takes `v1 → v2 → v3`:

```js
{ name: 'Bob', email: 'unknown@example.com', verified: false }
```

Saved again, it is at `v3`. Old versions are only ever read. Versions go up one at
a time, and TypeScript catches a step that forgets a field.

## 3. Data from before

[3-data-from-before.ts](./evolving-lessons/3-data-from-before.ts)

Most apps have data before they have an ESchema, so their rows have no `_v`. Such a
row is read as `v1`. So make `v1` the shape the data really has, and starting to
use ESchema changes nothing. A row that does not fit `v1` fails. It is never
guessed to be another version.

Never change `v1` after that. Add a version.

## 4. Convert, remove, rename

[4-convert-remove-rename.ts](./evolving-lessons/4-convert-remove-rename.ts)

- **Convert**: a field may be one thing when stored and another in code, such as a
  `Date` stored as text.
- **Remove**: give the field as `null`, and leave it out of what the step returns.
- **Rename**: remove the old field, add the new one, and copy the value.

## 5. A single value

[5-a-single-value.ts](./evolving-lessons/5-a-single-value.ts)

A status is one word, so there is no object to put `_v` on. `ValueESchema` wraps
it: `{ _v: 'v2', _value: 'review' }`. A word with no wrapping is read as `v1`, like
a row with no `_v`. Each version replaces the whole shape, instead of naming
fields.

## 6. A schema inside another

[6-a-schema-inside-another.ts](./evolving-lessons/6-a-schema-inside-another.ts)

Use `Address.schema` as a field, or in an array. Each address has its own `_v` and
takes its own steps. Two addresses in one list may be at different versions.

So a new version of the address changes what the ticket reads as, although the
ticket is still at `v1`:

```js
[{ city: 'Pune' }, { city: 'Lima' }][
  ({ city: 'Pune', country: 'unknown' }, { city: 'Lima', country: 'unknown' })
];
```

When you change a schema, look at everything that holds it.

## 7. No value is `null`

[7-no-value-is-null.ts](./evolving-lessons/7-no-value-is-null.ts)

Use `Schema.NullOr`. Optional fields and `undefined` do not type check. A step then
always finds every field, and every version has one shape.

## Before you go

- Names that start with `_` belong to std-toolkit.
- A step runs on any read, at any time. Give it no clock, no randomness, and
  nothing to fetch.
- Steps run when reading, never when writing.
- A schema is finished once it is built. Give every version before `build()`.
- While modules are still loading, a schema from another one may not exist yet. Use
  its fields inside functions, not at the top of a file.
