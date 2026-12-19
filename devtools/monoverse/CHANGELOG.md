# @kestack/monoverse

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
