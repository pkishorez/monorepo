# Only what changed is checked

Every value is still checked against its Schema, in every build, as [ADR 0020](0020-every-value-is-checked-against-its-schema.md) decided. A new Model or new Props is now checked only where it differs from the one it replaces: that one matched, so a field or a list item that is the same value as there still matches.

In a list, an item is compared with the one at its place counted from the start and from the end, so one put in or taken out leaves the rest unchecked.

It goes down through structs, lists, and either of them written with `NullOr` or `UndefinedOr`. Everything else is checked whole when it changes: a record, a tagged union, a class, and a struct or list with a check of its own, such as one that compares two fields. A value the short way does not pass goes through the whole check, which alone decides and words the error.

A Message is checked once, where it comes in: at the Send, at an Emit, or as Replay plays it.

Renaming a board of 10,000 ids drops from 123µs to about 4µs, and changing one item of 500 from 247µs to about 9µs.

## Considered Options

- **A flag that turns checks off**: rejected for now. With this, it saves about 2µs a Message at most, and a bad value would be kept silently.
- **Checking changed fields, not items**: rejected. An Update that changes one item gives a new list, so a list would still be checked whole.

## Consequences

- An Update must not mutate the Model it is handed. A value changed in place is the same value, so it is not checked.
- A Snapshot handed to `Runtime.make` is trusted, as before. A wrong value in it used to throw at the first Update that changed the Model; now only when that value changes. `Snapshot.load` and `restore` check it whole.
