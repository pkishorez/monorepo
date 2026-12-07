---
'@kestack/cli-platform': patch
---

`ActorPlugin` now reports its Plugin's state to its parent as an Emit, instead of through the `Plugins` Capability. The package now needs Effect 4.1.5.

**Breaking**

- Stop providing `Plugins`. It is gone from `./plugins` and `./plugins/contract`, and `ActorPlugin` no longer requires it.
- Listen for `Reported` instead. The Actor Emits `Reported` with its `PluginState` to its parent. A CLI turns `Reported` into a Message of its own.
- Install `effect` `^4.1.5`.

**Patch**

- A Plugin's Release whose file is missing now says it has no file and tells you to run the build.
- Runs on Kabuki's new Runtime.
- Every export lists a `@kestack/source` condition pointing at the TypeScript source, for development in the monorepo.
