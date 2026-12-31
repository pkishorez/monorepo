# A value is compared as it is, not as JSON

**Status:** accepted

Replaces what [ADR 0053](./0053-an-actor-reads-data-from-outside-as-declarative-workers.md) says of a value equal to the one kept: it is now compared by Effect's `Equal`, not by its encoded JSON.

## Why

Both values were encoded, sorted and written out as JSON on every `set`, however little had changed. In a chat of 4,000 messages that took about 45 ms for every few words an agent wrote. `Equal` stops at every part that is the same object, so a list that hands on its unchanged items costs little more than its length.

## Considered Options

- **Trust the read, and compare by reference**: rejected. A read that answers the same thing twice, made anew, would add an entry and draw again.
- **A comparison of our own**: rejected. `Equal` already knows dates, maps and Effect's own data.

## Consequences

- Two values that encode alike but are not `Equal` now add an entry: a field that is `undefined` in one and left out of the other, or two of a class that has no `Equal`. That draws once more than needed, and never misses a change.
- A value handed to `set` must not be changed in place afterwards. The same object is the same value, as before.
