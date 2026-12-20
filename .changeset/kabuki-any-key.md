---
'@kestack/kabuki': patch
---

**Fix**

- A keyed Child whose key holds a lone surrogate, such as `'\uD800'`, no longer stops the Runtime with "URI malformed". Its Path writes the lone surrogate as `%uD800`, so any string key round-trips through a Path. Every other key is written as before, so saved Snapshots and DevTools ids keep working.
