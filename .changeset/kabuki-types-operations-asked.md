---
'@kestack/kabuki': patch
---

`@kestack/kabuki/types` gives `OperationsAsked`, `Answers`, `Level`, `Slot` and `Worker`, the types `build` returns. Without them, a package that exports an Actor could not write its declarations, and its build failed with TS2883.
