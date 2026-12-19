---
'@kestack/std-toolkit': patch
---

**Patch**

- Every file in `dist` has a source map and every `.d.ts` a declaration map, so go-to-definition lands in the source it ships. Its tests are no longer in the package.
- `better-sqlite3` is an optional peer: `/db/sqlite/better-sqlite3` imports it.
