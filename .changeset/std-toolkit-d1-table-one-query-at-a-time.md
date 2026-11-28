---
'@kestack/std-toolkit': patch
---

`D1.table` from `@kestack/std-toolkit/alchemy` sends its setup queries one at a time. Under `alchemy dev`, each query boots its own workerd over the local database's SQLite file, and the two snapshot reads the check ran together failed with `SQLITE_BUSY`, so a new local table never set up.
