---
'@kestack/monoverse': patch
---

**Patch**

- It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.
- A `monoverse.json` with `sourceRoots` or `preset`, from before 0.0.1, is told what replaced it: `covers`, and `folders` and `exports`.
