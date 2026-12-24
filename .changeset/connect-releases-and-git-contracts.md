---
'@kestack/connect-cloud': patch
'@kestack/connect-cloud-server': patch
'@kestack/connect-cloud-ui': patch
'@kestack/connect-contracts': patch
'@kestack/connect-releases': patch
---

Connect contracts now diff against the `connect-prod` Git tag (using a committed `contracts.json` snapshot) instead of fetching `/contracts.json` from production. Extracted `@kestack/connect-releases` for R2 bucket layout and stage-aware publishing (`prod` uses exact `package.json` versions; non-prod stages append `.1`, `.2`, … so nothing is overwritten), and wired Connect into `release.yml`, `deploy.yml`, and `cleanup.yml` via `apps/connect/alchemy.run.ts`.
