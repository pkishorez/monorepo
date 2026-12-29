---
'@kestack/std-toolkit': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
- **Breaking:** `alchemy`, `@alchemy.run/aws` and `@alchemy.run/cloudflare` must be `2.0.0-beta.88`. The first deploy upgrades the Cloudflare state store of the whole account, and an older Alchemy then refuses it: update every project that shares the store together.
- **Breaking:** `better-sqlite3` must be `13.2.0`, and `@sqlite.org/sqlite-wasm` `3.55.0-build1`.

**Minor**

- `@kestack/std-toolkit/db/rpc` serves a StdTable's storage through an RPC group you already have.
- `IDB.storage` opens stores for tables the client defines, in a database of their own.
