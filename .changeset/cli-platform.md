---
'@kestack/cli-platform': patch
---

`ActorPlugin` reports where its Plugin stands to its parent as an Emit, in place of the `Plugins` Capability, and the package moves to Effect 4.1.5.

**Breaking**

- `Plugins` is gone from `./plugins` and `./plugins/contract`, and `ActorPlugin` no longer requires it. The Actor Emits `Reported` with its `PluginState` to its parent; a CLI hears it by turning `Reported` into a Message of its own instead of Providing `Plugins`.
- The `effect` peer is now `^4.1.5`.

**Minor**

- Every export lists a `@kestack/source` condition pointing at the TypeScript source, for development in the monorepo.

**Patch**

- A Plugin's Release whose file is missing now says it has no file and to run the build.
- Runs on Kabuki's new Runtime.
