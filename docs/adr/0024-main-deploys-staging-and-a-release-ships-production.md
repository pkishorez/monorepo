# Main deploys staging, and a release ships production

Status: accepted. Adds a second Auth Worker to
[ADR 0016](0016-the-auth-worker-deploys-from-this-monorepo.md) and replaces
its approval of each deploy; the rest of it stands.

A push to main deploys every changed app to staging, with test builds of the
packages. Merging **Deploy to production**, the pull request Changesets keeps open,
publishes the packages to npm and then deploys every app to production.
Nothing else changes production.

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

- **A second button that deploys the apps**: rejected. Packages and apps went
  out in two steps that had to be done in the right order.
- **A person approving each Auth deploy**: rejected. Auth's database and
  secret are protected in its Stack instead: a plan that would replace or
  delete either fails.

## Consequences

- A release ships everything on main. One app cannot be held back.
- A change without a changeset waits on staging for the next release, so a
  pull request that changes a package must bring one.
- Staging and previews share one Auth Worker, with its own accounts, database
  and secret. A preview cannot be deployed before it is.
- The Google client lists both callback addresses.
- A fix goes out by merging it and releasing again. An older commit is never
  deployed over newer data.
