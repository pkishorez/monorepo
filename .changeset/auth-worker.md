---
'auth-worker': patch
---

This is the one Auth Worker every kestack app signs in through. It deploys from this monorepo to auth.kishore.app and runs locally at auth.kishore.computer.

**Minor**

- A new app deploys auth-toolkit's Auth Worker. It moved from `pkishorez/mine` with its Alchemy Stack, Stage and resource names unchanged, so its D1 database and secret carry over.
- The `ADMIT` secret sets who may sign in.
- `pnpm -F auth-worker dev` runs one local Auth Worker for every worktree. It serves its pages from auth-toolkit's source, with no build first.

**Patch**

- Under `alchemy dev`, Vite's own CORS is off. A preflight from an app such as Connect now reaches the Auth Worker, which trusts it, instead of being refused by Vite.
- The Connect app signs in through the system's sheet: `app.kishore.connect` is among the native schemes, beside Hybrid's.
