---
'@kestack/devtools-kabuki': patch
---

**Patch**

- It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.
- It is marked free of side effects, CSS aside, so a production build drops it when `connect` is only called under `import.meta.env.DEV`: about 38 KB gzipped less in Bexify.
