---
'@kestack/std-toolkit': patch
'@kestack/replica-toolkit': patch
---

`QueryResult`, with `QueryResult.schema` and `QueryDefect`, moves from `@kestack/kabuki/query`, which is gone, into `@kestack/std-toolkit/replica`. Replica Toolkit reads it from there.
