---
'@kestack/connect': patch
'@kestack/connect-plugin': patch
'@kestack/connect-plugin-server': patch
'@kestack/connect-cloud': patch
'@kestack/connect-hub': patch
'@kestack/connect-deploy': patch
'@kestack/connect-cloud-contract': patch
'@kestack/connect-plugin-contract': patch
---

**Breaking:** every Computer must run `npm i -g @kestack/connect@latest` once.

Contract generations are now the only check between versions. The hand-typed minimum is gone: `minCli` leaves `cli/package.json`, `Plugin.define`, `plugin.json` and Cloud.

- Cloud refuses a CLI that sends no contract generations, which is every CLI from before this release, or one on another Heartbeat generation. It answers with one line: run `npm i -g @kestack/connect@latest`, then start it again. The Hub shows that Computer as **Update required** with the same command.
- `plugin.json` must name its `contracts`. Connect refuses a Plugin an older kit built, saying to rebuild it with the current kit, and runs a Plugin only on the Host API generation it was built against.
- `Plugin.define` no longer takes `minCli`: remove it from your `plugin.ts`.
- `belowMinimum` is now `olderThan`, and `VERSION_HEADER` is gone: the CLI no longer sends its version in a header.
