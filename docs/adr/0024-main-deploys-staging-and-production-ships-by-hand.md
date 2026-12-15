# Main deploys staging, and production ships by hand

Status: accepted. Adds a second Auth Worker to
[ADR 0016](0016-the-auth-worker-deploys-from-this-monorepo.md); the rest of
it stands.

A push to main deploys every changed app to staging, and never to
production. Production changes only when someone runs **Verify and ship** on
main with the stage `prod`, and only for a commit whose run on main passed.

Everything that is not production is on a domain of its own:

| Stage     | Address                   | Signs in through   |
| --------- | ------------------------- | ------------------ |
| `prod`    | `<app>.kishore.app`       | `auth.kishore.app` |
| `staging` | `<app>.kestack.dev`       | `auth.kestack.dev` |
| `pr<N>`   | `pr<N>-<app>.kestack.dev` | `auth.kestack.dev` |

**Why.** Merging used to ship, so the first place a merged change ran whole
was production. And previews signed in through production's Auth Worker,
under its cookie domain: the code of an unmerged pull request was handed the
cookie of anyone signed in to production who opened it. A second domain makes
that impossible, where a second name under `kishore.app` would not.

## Considered options

- **A `develop` branch**: rejected. It keeps two long-lived branches in step,
  and the commit tested is not the one that ships. Staging gives the same
  pause with one branch.
- **Staging at `*.staging.kishore.app`**: rejected. Auth's cookie is set for
  all of `kishore.app`, so staging would still be sent it.

## Consequences

- Staging and previews share one Auth Worker, with its own accounts, database
  and secret. A preview cannot be deployed before it is.
- The Google client lists both callback addresses.
- A fix goes out by merging and shipping again. An older commit is never
  deployed over newer data.
