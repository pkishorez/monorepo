# Verify and ship

Three workflows do everything:

| File                                              | What it does                                         |
| ------------------------------------------------- | ---------------------------------------------------- |
| [`release.yml`](../.github/workflows/release.yml) | "Verify and ship": the whole flow below              |
| [`deploy.yml`](../.github/workflows/deploy.yml)   | Deploys one app to one stage; `release.yml` calls it |
| [`cleanup.yml`](../.github/workflows/cleanup.yml) | Destroys a pull request's previews once it closes    |

`release.yml` runs at three moments, and does more at each:

| You                            | It runs                                                                |
| ------------------------------ | ---------------------------------------------------------------------- |
| Open or change a pull request  | Checks, previews                                                       |
| Merge it to `main`             | Checks, staging, then opens or updates the PR **Deploy to production** |
| Merge **Deploy to production** | Checks, packages to npm, then every app to production                  |

```text
Plan ─┬─ Lint ──────────┐
      ├─ Test ──────────┤
      ├─ Contracts ─────┼─ Checks ─── Release ─── Production
      ├─ Deploy ────────┘             (on main)   (on a release)
      ├─ Test packages
      └─ Release summary (on a pull request)
```

**Plan** is the first job, not a file: it looks at which files changed, and
chooses the tests and deploys. **Deploy** makes previews on a pull request and
staging on `main`. Auth has no previews: a pull request only plans its production. The jobs beside each other run at once. A failed one fails
`Checks`, which stops the merge and the release, but for **Test
packages** and **Release summary**.

**Contracts** compares the versions of Connect's contracts with what
production publishes. What it checks is in
[their README](../apps/connect/contracts/README.md).

## Paused while Connect is built

Merging deploys no app, to staging or to production. Packages are released as
usual: test builds go to pkg.pr.new, **Deploy to production** is kept up to date,
and merging it publishes the packages to npm. A pull request still gets its
previews, and a manual run still deploys the app it names.

To resume, set `MAIN_DEPLOYS_PAUSED` to `false` in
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
That merge is the only button and the only approval. Changesets keeps the PR
open. On every push to `main`,
[`release-summary.mjs`](../.github/scripts/release-summary.mjs) writes in it what
goes out: first what breaks, then the websites, then the packages. A break is a line
that starts with `**Breaking:**` in a changeset, a new major of a package past
`0.x`, or a contract of Connect with `breaks` in its `versions.json`.

A run on main ships when it finds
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
preview. Closing a PR runs `cleanup.yml`. Deployment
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
- **`release-summary.mjs`** writes the text of **Deploy to production**, and what
  each pull request adds to the next release. **`pull-request-body.mjs`** puts
  the latter below what the author wrote.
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
