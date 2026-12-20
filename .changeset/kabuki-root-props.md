---
'@kestack/kabuki': patch
---

A root Instance may take Props, so any Actor can run as the root of its own Runtime, as a test or a tool needs.

- `Runtime.make` and `Runtime.scoped` take `props` beside `input`, required when the root's Actor declares Props, live and in `mode: 'snapshot'`.
- `runtime.setProps(props)` hands the root new Props, as a parent hands a Child new ones: its Children and Workers follow, and none of its rules runs.
