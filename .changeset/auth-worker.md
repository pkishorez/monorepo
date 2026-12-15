---
'auth-worker': patch
---

The one Auth Worker every kestack app signs in through now deploys from this monorepo, to auth.kishore.app. Its database and secret carry over.

- The Hybrid and Connect phone apps sign in through the system's sheet, and an app that serves its own pages signs in as a Device, from `kestack-page.invalid`.
- The sign-in pages are a static app that opens offline.
- Staging and previews have their own Auth Worker at auth.kestack.dev, with its own accounts.
- A deploy that would replace or delete its database or secret fails.
- `pnpm -F auth-worker dev` runs one local Auth Worker for every worktree.
