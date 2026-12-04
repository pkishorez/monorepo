---
'use-effect-ts': patch
---

Moves to Effect 4.1.5. Nothing else in the API changes.

**Breaking**

- The `effect` peer is `^4.1.5`: install Effect 4.1.5 or newer.

**Minor**

- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing that does not ask for it changes.

**Patch**

- The README points at the former `apps/alchemy-console` by its tag, `alchemy-console-old`.
