# @kestack/monoverse

## 0.0.3

### Patch Changes

- [#184](https://github.com/pkishorez/monorepo/pull/184) [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Breaking**

  - **Breaking:** install `@oxlint/plugins` `^1.99.0`, from `^1.94.0`.

## 0.0.2

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`1dfcab2`](https://github.com/pkishorez/monorepo/commit/1dfcab257b73f114a8da7eb7e101635355f9a39e) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.
  - A `monoverse.json` with `sourceRoots` or `preset`, from before 0.0.1, is told what replaced it: `covers`, and `folders` and `exports`.

## 0.0.1

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - First release. `@kestack/monoverse` checks who may import what, as each package's `monoverse.json` says, and ships the oxlint rules this monorepo's code follows.

  **Minor**

  - `monoverse lint` checks the package it runs in, or every package of the workspace. `--staged` checks the whole workspace with what is staged.
  - `monoverse.json` has four keys: `covers`, the folders checked; `exports`, who may import each `package.json` export; `folders`, the doors inside the package; and `exceptions`, each with its `why`.
  - A parent imports the index file of any module below it; a child never imports its parent; no cycles. A door, guest list or exception that lets nothing through is a problem.
  - `/oxlint` is an oxlint plugin with `no-comments`, `no-comment-text`, `no-star`, `values-before-types` and `contract-values`, and `rules`, the oxlint rules to spread into a config.
  - The JSON Schema of `monoverse.json` ships with the package at `https://unpkg.com/@kestack/monoverse/schema.json`.
  - `openRepo` runs the same checks from code.
