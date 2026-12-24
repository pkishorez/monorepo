# @kestack/replica-toolkit

## 0.0.9

### Patch Changes

- [#183](https://github.com/pkishorez/monorepo/pull/183) [`487284e`](https://github.com/pkishorez/monorepo/commit/487284edd88bfff8809aea0fb2ec3687ee80cf3a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A slow mutation no longer holds back its list: rows that sync brings while the backend works show at once, and only the answer itself is swapped in as one step. A mutation that fails undoes its own changes and never another mutation's.

  In a Collection or Single without `version`, a mutation's answer that is left out because sync changed its row meanwhile now makes the source refresh, so a saved change no longer goes from the screen until the next sync.

- [`e942cb8`](https://github.com/pkishorez/monorepo/commit/e942cb826948e84c71efc2956154078c6863da8e) Thanks [@pkishorez](https://github.com/pkishorez)! - Serve StdTable and Replica storage through an existing RPC group with `@kestack/std-toolkit/db/rpc` and `@kestack/replica-toolkit/rpc`. `IDB.storage` supports client-defined tables.
- Updated dependencies [[`4e2ed18`](https://github.com/pkishorez/monorepo/commit/4e2ed18c7449581a24fc73e24a6de72b111c9f92), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`e942cb8`](https://github.com/pkishorez/monorepo/commit/e942cb826948e84c71efc2956154078c6863da8e)]:
  - @kestack/kabuki@0.0.8
  - @kestack/std-toolkit@0.0.9

## 0.0.8

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`3abe2ee`](https://github.com/pkishorez/monorepo/commit/3abe2ee7ffb5c31eadef47475eb1f6be20ef4ea4)]:
  - @kestack/kabuki@0.0.7
  - @kestack/std-toolkit@0.0.8

## 0.0.7

### Patch Changes

- [#165](https://github.com/pkishorez/monorepo/pull/165) [`efacd4d`](https://github.com/pkishorez/monorepo/commit/efacd4d39df4e0755c922bd76c9b940207981b9d) Thanks [@kishorenuma](https://github.com/kishorenuma)! - First release. `@kestack/replica-toolkit` keeps a copy of your backend's data in the browser for a Kabuki app: shown at once on the next visit, offline too, then brought up to date.

  **Minor**

  - `Replica.collection` keeps many rows and `Replica.single` one value, both on TanStack DB.
  - `Replica.query` is a live query an Actor reads in its `data`.
  - `Replica.mutation` shows a change at once, sends it, and takes it back if the backend refuses. `Replica.transactions` lists what is pending or failed.
  - `Sync.oldToNew`, `Sync.newToOld` and `Sync.snapshot` fetch a list in order, newest page first, or whole. Each can poll or follow a stream. `RetryAfter` sets the first wait after a failure.
  - `Partition.by` syncs only the part of a Collection a query asks for.
  - Groups keep each account's data apart, and clear it at sign-out.
  - Pick where rows live with `/opfs`, `/idb` or `/memory`. Tabs share one copy.
  - `/std-toolkit` gives `stdEntity`, `stdSingle` and `stdRow` for std-toolkit's entities.
  - A Schema that changes starts a new copy and fetches its rows again, so an old tab keeps working beside a new one.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/kabuki@0.0.6
  - @kestack/std-toolkit@0.0.7
