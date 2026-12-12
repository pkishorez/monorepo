# Describing shapes

A snapshot writes down the shape of what is stored. It uses a small language of
its own, not Effect's. A change in how Effect describes itself can then never
change a stored snapshot. The reasons are in
[ADR 0016](./adr/0016-own-snapshot-type-language.md) and
[ADR 0017](./adr/0017-encoded-form-is-json-and-every-version-upgrades.md).

## What is written down

- **Only the stored side.** A `Date` in code that is stored as text is text. What
  code makes of it may change freely.
- **A nested ESchema by name.** Its own versions are written down once.
- **The kind of schema.** The `_v` stamp, and the `{ _v, _value }` around a single
  value, follow from it, so they are not repeated.
- **An enum** as its values, since only those are stored.
- **A field of `fromType`** as unknown: it is stored as given, and nothing guards
  its shape.
- **A shape that holds itself** as "go back this many levels", so no made-up name
  enters a snapshot. Two suspends of one schema close the same loop.

`findUndescribableField` says which field cannot be written down, and why. A
schema is asked when it is built, so a field that cannot be saved is refused
there.

## What JSON can hold

Every database and every transport gets the stored form as JSON. Encoding refuses
a value JSON would drop or change: a number that is not finite, `undefined`, a
bigint, a symbol, a function, a list with holes, a value that holds itself, a
hidden property, a `toJSON` method, or an object that is not plain, such as a
`Map`. JSON writes `null` for `NaN`, and the row would no longer read.

A conversion's own stored form is not the app's to check: one that stores a plain
number is accepted when it is built, and a number that is not finite is refused
when it is saved.

## Checks

A check, such as a smallest length, is written down so people can see it. Effect's
own checks are known by name. Any other needs a name:

```ts
Schema.String.check(
  Schema.makeFilter(isSlug, checkAnnotation({ name: 'slug' })),
);
```

`checkAnnotation` can also rename a known check, which is how one field holds two
of the same kind. A conversion's own checks are not the app's, so they are neither
written down nor refused.

`entityReference` on a field says which entity its value names. It changes nothing
that is stored.

## Comparing two shapes

A row in the table passed the old checks. So on a shipped version a check may be
removed or loosened, never added or tightened: a row that fails it would no
longer read. Adding `finite` to a number is the exception. JSON could not have
stored another kind in a form that reads back.

In a union, a branch that only moved is unchanged. The branches left over are
compared in order.

A committed snapshot file that does not read is never replaced, not even with
`vitest -u`. It is what breaking changes are judged by, so replacing it would
accept them unseen.

## Testing that old versions upgrade

`expectUpgradable` makes values each version could hold and stores them with that
version's own fields. A value that version could not store is skipped, since no
such row exists. A row passes when it reads as the latest shape, keeps its id and
every path that must not change, saves, and reads back the same. A path the old
version did not have has nothing to keep. A nested schema keeps no paths of its
own: what must not change is for the outer one to say.

The values are the same on every run. `seed` gives others.
