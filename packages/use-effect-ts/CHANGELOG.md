# use-effect-ts

## 0.0.13

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - `use-effect-ts` moves to Effect 4.1.5. Nothing else in the API changes.

  **Breaking**

  - Install Effect 4.1.5 or newer. The `effect` peer is `^4.1.5`.

  **Patch**

  - Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing changes for code that does not ask for it.
  - The README points at the former `apps/alchemy-console` by its tag, `alchemy-console-old`.

## 0.0.12

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - Moves to stable Effect 4: the `effect` peer is now `^4.0.0` instead of `4.0.0-rc.112`, and the `react` peer is `^19.0.0` instead of exactly `19.2.8`. Declares the MIT license in `package.json`, and the root entry's `types` now points at its declaration file, so TypeScript sees the hooks' types.
