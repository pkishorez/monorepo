# @kestack/cli-platform

## 0.0.6

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - `ActorPlugin` now reports its Plugin's state to its parent as an Emit, instead of through the `Plugins` Capability. The package now needs Effect 4.1.5.

  **Breaking**

  - Stop providing `Plugins`. It is gone from `./plugins` and `./plugins/contract`, and `ActorPlugin` no longer requires it.
  - Listen for `Reported` instead. The Actor Emits `Reported` with its `PluginState` to its parent. A CLI turns `Reported` into a Message of its own.
  - Install `effect` `^4.1.5`.

  **Patch**

  - A Plugin's Release whose file is missing now says it has no file and tells you to run the build.
  - Runs on Kabuki's new Runtime.
  - Every export lists a `@kestack/source` condition pointing at the TypeScript source, for development in the monorepo.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/kabuki@0.0.6
  - @kestack/std-toolkit@0.0.7

## 0.0.5

### Patch Changes

- [#104](https://github.com/pkishorez/monorepo/pull/104) [`b8eac00`](https://github.com/pkishorez/monorepo/commit/b8eac00499dc3920c3cce10db1187537d459b45b) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Session in a git Project starts on the branch you pick.

  **New**

  - If that branch is checked out somewhere, the Session runs there. If not, the Project's folder switches to it, or the Session gets a new Worktree on its own `ke-code/` branch, named after its first Title.
  - The code Plugin lists a Project's branches and streams each step of a start.
  - A start whose git step or Agent fails (`HarnessFailed`) keeps nothing: no Session, no messages, and no Worktree or branch made for it while that branch has no commits of its own.
  - cli-platform: every Plugin gets a shared folder that outlives a Connection (`pluginShared`). New Worktrees live there.

  **Known limits**

  - A Project with no commits starts on its current branch and can't make a Worktree yet.
  - If Connect stops between a new Session's first message and its save, that message is left without a Session.

- Updated dependencies [[`85d0632`](https://github.com/pkishorez/monorepo/commit/85d063272beee88e041d0fb0734af2e0a0ceeb68), [`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed), [`daadcde`](https://github.com/pkishorez/monorepo/commit/daadcdebc5f79a7a8b92b4edbb31a6083ff3414a), [`3e336a0`](https://github.com/pkishorez/monorepo/commit/3e336a09571e36f3934f47935f5864690b959497)]:
  - @kestack/kabuki@0.0.5
  - @kestack/std-toolkit@0.0.6
