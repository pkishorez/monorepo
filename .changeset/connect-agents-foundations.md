---
'@kestack/connect-protocol': patch
'@kestack/connect-plugin': patch
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/connect-hub': patch
---

The groundwork for a Chat with an agent in every app (ADRs 0063 to 0066).

- `Action.make` is replaced by `Action.query` and `Action.mutation`, which takes a required `risk`: `safe`, `warning` or `danger`. A query's MCP tool is `readOnlyHint: true`, a `danger` mutation adds `destructiveHint: true`, and every tool carries `_meta['connect/risk']`. `plugin.json` gains `tools`, each with its `risk`, and still writes `changes` and `confirm` for older CLIs.
- `Plugin.define` takes `keys`, `agents`, `files` and `network`, written to `plugin.json` as `permissions`. `Plugin.key(name)` reads a declared Key from `CONNECT_KEY_<NAME>`.
- `Card.for(action, { load?, render })` and `Plugin.ui`'s `cards` declare how a Chat shows a mutation before it runs.
- A Plugin's `skill.md` ships in its Package.
- `@kestack/connect-protocol/agent` holds the shared Schemas (`ModelChoice`, `ProviderState`, `KeyInfo`, `ChatInfo`, `ChatEvent`, `Attention`, `Notes`) and the CLI's `AgentsApi` and `ChatsApi`. `HostRpc` gains the `Agent*` calls, which the Hub refuses for now. `mayCall` gains the Chat caller, and `forward` the Chat credential.
- Cloud's one MCP gives a tool from a Plugin built before risk a `connect/risk` from its hints.
