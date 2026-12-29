---
'use-effect-ts': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
- **Breaking:** `use-effect-ts/query` is gone, and TanStack Query with it: `useEffectQuery`, `effectQueryOptions` and the re-exported client, provider and hook. Call `@tanstack/react-query` yourself, with `Effect.runPromise(effect, { signal })` as its `queryFn`. The hooks at `use-effect-ts` stay as they are.
