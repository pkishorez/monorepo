---
'@kestack/std-toolkit': patch
---

- Replica: a Strategy that crashes with a defect shows as a `Failure`, with the rows kept, and its scope tries again like one that fails. Before, the scope stopped syncing without a word.
