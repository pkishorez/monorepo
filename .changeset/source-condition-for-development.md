---
'@kestack/kabuki': patch
'use-effect-ts': patch
'@kestack/use-gesture': patch
'@kestack/use-keys': patch
'@kestack/ai-toolkit': patch
'@kestack/auth-toolkit': patch
'@kestack/rpc-toolkit': patch
'@kestack/std-toolkit': patch
'@kestack/web-platform': patch
'@kestack/effect-tracer': patch
'laymos': patch
'@kestack/monoverse': patch
'@kestack/connect': patch
---

Every export lists a `@kestack/source` condition first, pointing at the package's TypeScript source, for development in the monorepo: `pnpm dev` runs workspace packages from `src` with no build first. Nothing that does not ask for the condition changes; it reads `dist` as before. Under `vite dev` the Web Platform's `app()` asks for it in every environment, and under `alchemy dev` its `backend()` does for a Worker's bundle. The Web Platform's theme CSS is exported from `src`, which it publishes.
