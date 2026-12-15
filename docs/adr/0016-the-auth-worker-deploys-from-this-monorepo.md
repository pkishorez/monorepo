# The Auth Worker deploys from this monorepo, under the names Alchemy already knows

Status: accepted. [ADR 0024](0024-main-deploys-staging-and-a-release-ships-production.md)
adds a second Auth Worker, for staging and previews.

`auth.kishore.app` was deployed from `pkishorez/mine`'s `packages/auth`,
which checked this monorepo out to build auth-toolkit. It now deploys from
`apps/auth`, and `mine`'s package is deleted. Alchemy's state in Cloudflare
knows the live Worker by its Stack, Stage and resource ids, not by the repo,
so these stay exactly as they were: Stack `KishoreAuth`, Stage `prod`,
resources `Worker`, `authv2` and `AuthSecret`. A new `authv2` would be an
empty database, and a new `AuthSecret` would sign every User out.

There is one Auth Worker per cookie domain: `auth.kishore.app`, and one local
`auth.kishore.computer` for every worktree. Two local Auth Workers would
fight over the one host and the one cookie. An app's `dev:real` checks that
the local one answers and does not start its own.

## Consequences

- Who may sign in is the `AUTH_ADMIT` secret, not a list in code, as this
  repo is public.
- Test users at the Auth Worker are gone; fake mode signs in with
  auth-toolkit's Sign-in fake and never reaches it.
- Every deploy shows its plan and waits for approval on the
  `auth-production` environment. Changing the Alchemy names is a reset of
  every account, not a refactor.
