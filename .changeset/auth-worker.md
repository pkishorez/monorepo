---
'auth-worker': patch
---

The one Auth Worker every kestack app signs in through, deployed from this monorepo at auth.kishore.app, and run locally at auth.kishore.computer.

**Minor**

- A new app that deploys auth-toolkit's Auth Worker, moved from `pkishorez/mine` with its Alchemy Stack, Stage and resource names unchanged, so its D1 database and secret carry over. Who may sign in is the `ADMIT` secret.
- `pnpm -F auth-worker dev` runs one local Auth Worker for every worktree, serving its pages from auth-toolkit's source with no build first.

**Patch**

- Under `alchemy dev`, Vite's own CORS is off, so a preflight from an app such as Connect reaches the Auth Worker, which trusts it, instead of being refused by Vite.
