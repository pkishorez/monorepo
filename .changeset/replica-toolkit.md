---
'@kestack/replica-toolkit': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
- **Breaking:** `@tanstack/db` must be `^1.0.0-rc.1.10`, and `@sqlite.org/sqlite-wasm` `3.55.0-build1`.
- **Breaking:** a Single reads the errors its `error` schema names, and `ReplicaSyncError` for any other. The errors of its `fetch` are no longer in the type, as they never reached the screen: give it `error` to tell them apart.

**Minor**

- A mutation with a `queue` works offline: its change is saved on disk, shows at once, and is sent in order when the backend can be reached, also after a reload. `Replica.outbox` sends them, and a `run` that fails with `ReplicaOffline` is tried again.
- `run` of every mutation gets `{ id }` beside its args: one id for a change, the same each time it is sent.
- `Replica.preference` keeps one value a person chose on this device, such as a switch in Settings. It takes a `schema` and a `default`, is read as the plain value, and upgrades old values when its schema is an evolving one.
- `@kestack/replica-toolkit/rpc` serves Replica storage through an RPC group you already have. Every call of `ReplicaRpc.group` may fail, so whoever answers it can refuse any of them.
- A Single has `effect.latest(args)`: it fetches again, waits for the answer and gives it.
- `Sync.oldToNew` can be given `subscribe` alone, for a backend whose stream begins with every row after `after`.
- `Replica.keepLines` removes the queued changes of every line but the ones you keep, such as those of an account that signed out.

**Patch**

- A query of many rows costs much less when one of them changes: every row that did not change is given as the same object as before, so what shows it can tell. While a query only fetches, its whole list is that same object too.
- A slow mutation no longer holds back its list: rows that sync brings while the backend works show at once. A mutation that fails undoes its own changes and never another mutation's.
- In a Collection or Single without `version`, a saved change no longer goes from the screen until the next sync when sync changed its row meanwhile.
