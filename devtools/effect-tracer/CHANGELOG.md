# @kestack/effect-tracer

## 0.0.18

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - `@kestack/effect-tracer` moves to Effect 4.1.5 and can be read from source in the monorepo.

  **Breaking**

  - Install Effect 4.1.5 or newer. The `effect` peer is now `^4.1.5`.

  **Patch**

  - Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
  - Nothing changes for code that does not ask for that condition. It reads `dist` as before.

## 0.0.17

No changes in this release.

## 0.0.16

No changes in this release.

## 0.0.15

No changes in this release.

## 0.0.14

No changes in this release.

## 0.0.13

## 0.0.12

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - Moves to stable Effect 4: the `effect` peer is now `^4.0.0`. ai-toolkit's `makePlaygroundSync` takes `store` instead of `platform`.
