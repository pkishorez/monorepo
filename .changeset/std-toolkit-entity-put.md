---
'@kestack/std-toolkit': patch
---

A keyed entity's `put` and `putOp` store an Entity from another system as it is, keeping its `_u` and `_d`: newer `_u` wins, a skip is not an error, and a version newer than the code knows fails with `NewerVersion`.
