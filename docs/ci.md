# Verify and ship

[Verify and ship](../.github/workflows/release.yml) owns the graph for a
pull request, a push to main and a manual run. The release job stays in
this file so the publishing workflow keeps its identity.

```text
Plan ─┬─ Previews on a PR, staging and package test builds on main
      ├─ Contracts ┐
      ├─ Lint ─────┤
      └─ Test ─────┴─ Checks ─── Packages to npm, or the release PR ─── Production apps
                                 (on main)                              (on a release)
```

Each selected preview can start as soon as planning finishes. Lint and
tests run alongside previews. A failure blocks merging through the required
check and leaves the preview available for debugging. A failed preview or
staging deploy fails `Checks` too. Package releases require passing checks.

**Contracts** compares the versions of Connect's contracts with what
production publishes, and is in
[`check-connect-contracts.yml`](../.github/workflows/check-connect-contracts.yml). What it
checks is in [their README](../apps/connect/contracts/README.md).

## Paused while Connect is built

No preview, staging or production deploy of an app starts by itself. Packages
are released as usual: test builds go to pkg.pr.new, **Deploy to production** is
kept up to date, and merging it publishes the packages to npm and deploys no
app. A manual run still deploys the app it names.

One exception: every push to `feat/connect-v2` deploys Hybrid, and only
Hybrid, to the stage `demo` at <https://demo-hybrid.kestack.dev>,
from [`preview-connect-v2.yml`](../.github/workflows/preview-connect-v2.yml).
Delete that file, and the branch in `preview.sh`, when the branch merges.

To resume, set `DEPLOYS_PAUSED` to `false` in
[`pipeline.mjs`](../.github/scripts/pipeline.mjs); that change deploys every
app to staging once. Production gets the apps at the next release after that.
The rest of this page is how it works when not paused.

## Staging and production

| You merge                             | What gets it                                       |
| ------------------------------------- | -------------------------------------------------- |
| Your pull request                     | Staging: the changed apps, and package test builds |
| The PR named **Deploy to production** | Production: packages to npm, then every app        |

**Staging** is at `<app>.kestack.dev`, the domain previews are on as
`pr<N>-<app>.kestack.dev`. Both sign in through `auth.kestack.dev`, whose
accounts and cookies are apart from production's. Every package is on
pkg.pr.new at the commit deployed.

**Production** ships when **Deploy to production**, the release PR, merges.
Changesets keeps that PR open and lists in it everything merged since the
last one, however many pull requests that is. A run on main ships when it finds
changesets removed since the last run that passed, and none left. If a deploy
fails, choose **Re-run failed jobs** on that run, or fix it and release again.
Never re-run an older run: it would deploy older code over newer data.

A plan that would replace or delete Auth's production database or
secret fails before it changes anything. Why it works this way is in
[ADR 0024](adr/0024-main-deploys-staging-and-a-release-ships-production.md).

## Tests, previews and manual runs

Tests use two groups of affected workspaces on a PR and four groups of
all workspaces on main. Each group runs its workspaces in sequence.
The runner for each job gets its own checkout and uses the common pnpm
store cache. Jobs wait through GitHub dependencies without polling.
The required check is still named `Checks`.

Only same-repository PRs outside the Changesets release branch can
preview. Closing a PR triggers separate cleanup workflows. Deployment
and cleanup share a lock per app and stage. A newer PR update replaces
the older run. Main keeps the running push and the newest pending push.
The plan compares against the last successful run on main to include
missed changes. The first unified push deploys every app to staging.

A pull request that changes a package must bring a changeset, an empty one
(`pnpm changeset add --empty`) when there is nothing to tell. The release PR
needs none: it removes them. GitHub holds that PR's own run, as a bot opens it:
choose **Approve and run** on the PR, and merge once `Checks` passes. The run
main starts on its branch by hand does not count for the PR.

## A new package on npm

npm lets `release.yml` publish a package through its Trusted Publisher, set on
the package's npm page: repository `pkishorez/monorepo`, workflow `release.yml`,
no environment, `npm publish` allowed. A new one expires when nothing is
published with it [within 2 days](https://docs.npmjs.com/trusted-publishers),
though npm still lists it. The publish then fails with `E404 Not Found - PUT`.

- Set it up at most 2 days before the package's first release. After that
  release it stays.
- If it expired, delete it, add it again, and choose **Re-run failed jobs** on
  the release run. Only the packages missing from npm are published.

## Manual runs

For a manual run choose **Verify and ship** and leave **target** at
`checks` or choose one app. Docs and Hybrid accept `staging`, `demo` or
`pr<N>`, and Auth `staging`. Any branch may go
to staging, until main's next push replaces it. A manual run never publishes
packages and never reaches production.

## Scripts

How workflows are named and written is in
[scripts.md](scripts.md#github-actions).

- **`pipeline.mjs`** selects apps and test groups from the event and
  affected workspaces. **`checks-scope.mjs`** skips lint and tests for
  changeset and changelog only PRs.
- **`preview.sh`** registers app previews for cleanup and checks that
  the PR is still open and the triggering commit is current.
- **`app-url.sh`** gives the address a Stage serves an app at.
- **`preview-plan.mjs`** lists every published workspace, which a pull request
  and main put on pkg.pr.new, so a package there depends on its siblings
  there. It gives pkg-pr-new the paths, and the build the filters that build
  them and what they depend on.
- **`test-plan.mjs`** splits the workspaces with tests into shards of near
  equal time, slowest first, each to the shard with the least time so far.
  The seconds it weighs them by were measured in CI in October 2026; they
  only balance the shards, and a workspace missing from them still runs, at
  a default weight. With `TEST_BASE` it keeps only the workspaces a change
  since then can affect: the ones it touches and those depending on them. A
  change outside every workspace (the lockfile, a root config, these
  scripts) tests them all, except a root Markdown file or a changeset.
- **`test.mjs`** runs one shard. With `--plan` it only says how many
  workspaces there are, so a job can skip its setup, and the filter that
  builds them. Each workspace's report is collected on its own, so reporters
  running at once never append unnamed summaries to the job summary, and a
  failure never stops the rest: every workspace shows in the report. A smoke
  test or an unhandled error can still fail a run whose tests passed.
