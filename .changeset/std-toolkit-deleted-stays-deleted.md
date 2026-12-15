---
'@kestack/std-toolkit': patch
---

A deleted IndexedDB database stays deleted: a table read or written after it was deleted fails instead of making it again, empty, and a setup that is interrupted makes nothing more. An `IDBConnection` has a new `existing`, which opens only a database that is there, and `IDB.bind` takes a `signal` that ends the binding. New `RetryAfter` in `./replica` sets how long a failed Strategy waits before its first retry, and before it opens a subscription that ended again.
