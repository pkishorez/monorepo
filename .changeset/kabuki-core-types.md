---
'@kestack/kabuki': patch
---

Tighten Core type safety and shorthand ergonomics: `Snapshot.init`, `Runtime.make`, and `Runtime.scoped` now type-check required `input`; `@kestack/kabuki/types` exports `DataOf<typeof Shape>`; `Command.make` accepts plain field maps for `args`; Operations with empty or all-optional struct `args` can omit the argument; and `OperationSelf` is marked deprecated in favor of `Self`.
