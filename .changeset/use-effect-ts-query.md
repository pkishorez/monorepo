---
'use-effect-ts': patch
---

**Breaking:** `use-effect-ts/query` is gone, and TanStack Query with it: `useEffectQuery`, `effectQueryOptions` and the re-exported client, provider and hook. An app that used them can call `@tanstack/react-query` itself, with `Effect.runPromise(effect, { signal })` as its `queryFn`. The hooks at `use-effect-ts` stay as they are.
