---
'laymos': patch
---

Laymos moves to Effect 4.1.5 and can run from source in the monorepo.

**Breaking**

- The `effect` peer is now `^4.1.5`: upgrade Effect to 4.1.5 or newer.

**Patch**

- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing that does not ask for it changes; it reads `dist` as before.
- The `laymos` command runs its source when the source sits beside it, so a change needs no build; installed from npm it runs `dist` as before.
