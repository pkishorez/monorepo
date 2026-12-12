# laymos

## 0.0.18

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - Laymos moves to Effect 4.1.5 and can run from source in the monorepo.

  **Breaking**

  - Install Effect 4.1.5 or newer. The `effect` peer is now `^4.1.5`.

  **Patch**

  - Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
  - Nothing changes for code that does not ask for that condition. It reads `dist` as before.
  - The `laymos` command runs its source when the source sits beside it, so a change needs no build. Installed from npm, it runs `dist` as before.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/effect-tracer@0.0.18

## 0.0.17

### Patch Changes

- Updated dependencies []:
  - @kestack/effect-tracer@0.0.17

## 0.0.16

### Patch Changes

- [#101](https://github.com/pkishorez/monorepo/pull/101) [`cacaf15`](https://github.com/pkishorez/monorepo/commit/cacaf15813485ad3ba06e7c656525c63ac4972ba) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Browser stories load `playwright-core` from the project first, as they do Vite, so they run from DevTools' bundle too.
- Updated dependencies []:
  - @kestack/effect-tracer@0.0.16

## 0.0.15

### Patch Changes

- Updated dependencies []:
  - @kestack/effect-tracer@0.0.15

## 0.0.14

### Patch Changes

- [#88](https://github.com/pkishorez/monorepo/pull/88) [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Dependencies updated to their latest versions.
- Updated dependencies []:
  - @kestack/effect-tracer@0.0.14

## 0.0.13

### Patch Changes

- Updated dependencies []:
  - @kestack/effect-tracer@0.0.13

## 0.0.12

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - Breaking: a new config format. A Project is one tree: a folder with an `index.ts` is a Module, any other folder a Wrapper, and the config is `sourceRoots`, `ignoredPaths`, `fileModules`, `rules` and `exceptions`. Layers, LayerGraphs, Module Graphs, `shared`, `exposed`, `docsPath`, `lint layers`, `lint modules` and `inspect layer` are gone, and an old config is rejected. `laymos lint` names both files of each Violation and the key that would allow it.

  Breaking: Stories are rebuilt. A Story is a folder with a `story.md` that links its sub-Stories, and each claim is a Proof (`*.proof.ts`, `Proof.make` or `Proof.browser`), run in the process or in real Chromium with a recording. Question-based Stories are removed. `laymos stories` exits when it is done, even when a Proof leaves a timer or a socket open, and Proofs load in a project without `"type": "module"`. An `ignoredPaths` entry that does not exist is now reported. Needs Effect `^4.0.0`; `vite` (`^8.0.0`) and `playwright-core` (`^1.63.0`, for browser Proofs) are optional peers.

- Updated dependencies [[`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9)]:
  - @kestack/effect-tracer@0.0.12
