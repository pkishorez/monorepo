---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/connect-deploy': patch
'@kestack/connect-cloud-contract': patch
---

`@kestack/connect` is now a small Launcher with no dependencies. Connect's own code, the Runtime, ships with each Cloud deploy, beside its apps.

- At each start `ke-connect` asks Cloud for the newest Runtime at `/rpc/cli/latest`, downloads it once, refuses it unless its sha256 matches, and runs it. Offline, it runs the one it kept. Runtimes are kept in `~/.cache/kestack/connect/runtimes/`; a Computer's data stays where it is.
- A Runtime's archive carries a lockfile, and the Launcher installs from it with `npm ci`, so the sha256 Cloud names pins every dependency.
- When Connect stops for an Update, the Launcher starts the newest Runtime. A new Runtime that fails before it is ready (before Cloud answers its first Heartbeat) is swapped back for the one before, unless Cloud no longer works with that one. One stopped with Ctrl-C is kept.
- Production Cloud now deploys before the Launcher reaches npm, so a fresh install always finds a Runtime.
- `--name` now also reads `KE_CONNECT_NAME`, as `--cloud` reads `KE_CONNECT_CLOUD`.
- **Once, on every Computer:** run `npm i -g @kestack/connect@latest` (or `npx @kestack/connect@latest`). A ke-connect from before the Launcher cannot update itself onto it; from then on, updates need no npm.
