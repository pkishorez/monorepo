---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
---

Each pull request gets its own Connect, and `pnpm dev:pr` connects this machine to it.

- Connect Cloud tells the commit it runs at `/rpc/version`.
- `dev:real` keeps its data in `KE_CONNECT_DEV_HOME` when set, else `apps/connect/.dev/`.
- `@kestack/connect` releases on its own, no longer with the toolkits.
- Production Connect deploys only once the `ke-connect` it expects is on npm as latest, installs and runs.
