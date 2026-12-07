---
'use-effect-ts': patch
---

`use-effect-ts` moves to Effect 4.1.5. Nothing else in the API changes.

**Breaking**

- Install Effect 4.1.5 or newer. The `effect` peer is `^4.1.5`.

**Patch**

- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing changes for code that does not ask for it.
- The README points at the former `apps/alchemy-console` by its tag, `alchemy-console-old`.
