---
'@kestack/auth-toolkit': patch
'laymos': patch
'@kestack/monoverse': patch
---

`@kestack/auth-toolkit/worker` has a `@kestack/source` twin that serves the pages through the deployment's own Vite, with `pages()` from the new `@kestack/auth-toolkit/worker/vite`, so the Auth Worker runs from source in this monorepo. `makeAuthWorker` pairs the Auth Worker with a pages app of its own. The `laymos` and `monoverse` commands run their source when it sits beside them.
