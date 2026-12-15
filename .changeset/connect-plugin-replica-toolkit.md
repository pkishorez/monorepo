---
'@kestack/connect-plugin': patch
---

A Plugin's page keeps its rows with `@kestack/replica-toolkit`.

- `Plugin.replica` is `Plugin.collection(name, { plugin, from })`, one per stream, and `Plugin.ui` and `Plugin.layer` take `collections` instead of `replicas`.
- `Plugin.mutation` is gone. Write with `Replica.mutation`, read with `Replica.query`, and see what failed with `Replica.transactions`. `Replica` and `ReplicaMemory` come from `@kestack/connect-plugin/ui`, so a page has one copy of them.
- `Plugin.Connect` is gone: an App gets its Computers as Props. `Plugin.layer` takes `storage` instead of `store`.
- A Collection a Plugin no longer lists in `collections`, as after a rename, has its rows deleted from this device.
- In Connect's apps, each account has one file on this device, `replica/<account>`. What an older page kept is deleted at the first open and fetched again; the Computer picked stays.
- About counts the bytes of a Computer's rows as what the rows hold. The rest of the file counts as the account's own.
