---
'laymos': patch
---

Laymos moves to Effect 4.1.5 and can run from source in the monorepo.

**Breaking**

- Install Effect 4.1.5 or newer. The `effect` peer is now `^4.1.5`.

**Patch**

- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
- Nothing changes for code that does not ask for that condition. It reads `dist` as before.
- The `laymos` command runs its source when the source sits beside it, so a change needs no build. Installed from npm, it runs `dist` as before.
