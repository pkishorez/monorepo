---
'@kestack/effect-tracer': patch
---

`@kestack/effect-tracer` moves to Effect 4.1.5 and can be read from source in the monorepo.

**Breaking**

- Install Effect 4.1.5 or newer. The `effect` peer is now `^4.1.5`.

**Patch**

- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
- Nothing changes for code that does not ask for that condition. It reads `dist` as before.
