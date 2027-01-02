# use-effect-ts

## 0.0.15

### Patch Changes

- [#184](https://github.com/pkishorez/monorepo/pull/184) [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Breaking**

  - **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
  - **Breaking:** `use-effect-ts/query` is gone, and TanStack Query with it: `useEffectQuery`, `effectQueryOptions` and the re-exported client, provider and hook. Call `@tanstack/react-query` yourself, with `Effect.runPromise(effect, { signal })` as its `queryFn`. The hooks at `use-effect-ts` stay as they are.

## 0.0.14

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - Every file in `dist` has a source map and every `.d.ts` a declaration map, so go-to-definition lands in the source it ships. Its tests are no longer in the package.

## 0.0.13

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - `use-effect-ts` moves to Effect 4.1.5. Nothing else in the API changes.

  **Breaking**

  - Install Effect 4.1.5 or newer. The `effect` peer is `^4.1.5`.

## 0.0.12

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - Moves to stable Effect 4: the `effect` peer is now `^4.0.0` instead of `4.0.0-rc.112`, and the `react` peer is `^19.0.0` instead of exactly `19.2.8`. Declares the MIT license in `package.json`, and the root entry's `types` now points at its declaration file, so TypeScript sees the hooks' types.
