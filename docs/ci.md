# Verify and ship

Two workflows do everything:

| File                                              | What it does                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------- |
| [`release.yml`](../.github/workflows/release.yml) | "Verify and ship": the whole flow below                                         |
| [`deploy.yml`](../.github/workflows/deploy.yml)   | Deploys one app to one stage when `release.yml` calls it, and destroys previews |

`release.yml` runs at three moments, and does more at each:

| You                            | It runs                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------- |
| Open or change a pull request  | Checks, previews                                                                  |
| Merge it to `main`             | Checks and staging at once, then opens or updates the PR **Deploy to production** |
| Merge **Deploy to production** | Checks and staging, packages to npm, then Docs, Auth and Connect to production    |

```text
Plan ─┬─ Lint ──────────┐
      ├─ Test ──────────┤
      ├─ Contracts ─────┼─ Checks ──┐
      ├─ Upgrade ───────┤           ├─ Release ─── Production
      ├─ Preview ───────┘           │  (on main)   (on a release)
      ├─ Staging (on main) ─────────┘
      ├─ Test packages
      └─ Release summary (on a pull request)
```

**Plan** is the first job, not a file: it looks at which files changed, and
chooses the tests and deploys. **Preview** runs beside the checks, on a pull
request only, so an app is online first. **Staging** does the same on `main`, so it is
live about three minutes after a merge, and may hold a change whose checks then
fail. **Production never does:** npm and production wait for every check and
for staging. Auth has no previews: a pull request only plans its staging. The jobs beside each other run at once. A failed one fails
`Checks`, which stops the merge and the release, but for **Test
packages** and **Release summary**.

**Contracts** compares Connect's contracts against the `connect-prod` Git tag
(moved after Connect ships to production), and refuses a break. What it checks is in
[their README](../apps/connect/contracts/README.md).

**Upgrade** starts the Connect that production offers now, on a stand-in
Computer, updates it to the new build, and checks that its Apps run and keep
their data. While production has no release, or cannot be reached, it starts
from the new build instead, so it never holds back a fix.

## Staging and production

| You merge                             | What gets it                                             |
| ------------------------------------- | -------------------------------------------------------- |
| Your pull request                     | Staging: the changed apps, and package test builds       |
| The PR named **Deploy to production** | Production: packages to npm, then Docs, Auth and Connect |

**Staging** is at `<app>.kestack.dev`, the domain previews are on as
`pr<N>-<app>.kestack.dev`. Both sign in through `auth.kestack.dev`, whose
accounts and cookies are apart from production's. They run in a Cloudflare
account of their own. Hybrid is a demo and stays on staging. Every package is
on pkg.pr.new at the commit deployed.

Keys are in two GitHub environments that hold the same names: `production`,
which only `main` may use, and `staging`, which previews use too. The
repository itself holds none.

**Production** ships when **Deploy to production**, the release PR, merges.
That merge is the only button and the only approval. Changesets keeps the PR
open. On every push to `main`,
[`release-summary.mjs`](../.github/scripts/release-summary.mjs) writes in it what
goes out: first what breaks, then the websites, then the packages. A break is a line
that starts with `**Breaking:**` in a changeset, or a new major of a package past
`0.x`. A contract of Connect never breaks: **Contracts** refuses it.

A run on main ships when it finds
changesets removed since the last run that passed, and none left. If a deploy
fails, choose **Re-run failed jobs** on that run, or fix it and release again.
Never re-run an older run: it would deploy older code over newer data.

A plan that would replace or delete Auth's production database or
secret fails before it changes anything. Why it works this way is in
[ADR 0024](adr/0024-main-deploys-staging-and-a-release-ships-production.md).

## Tests, previews and manual runs

Tests run in six groups: of the affected workspaces on a PR, and of
all workspaces on main. Each group runs its workspaces in sequence.
The runner for each job gets its own checkout and uses the common pnpm
store cache. Jobs wait through GitHub dependencies without polling.
The required check is still named `Checks`.

Only same-repository PRs outside the Changesets release branch can
preview. A newer PR update replaces the older run. Main keeps the running push and the newest pending push.
The plan compares against the last successful run on main to include
missed changes. The first unified push deploys every app to staging.

**Clean previews**, a job in `deploy.yml`, destroys every preview whose PR is
closed. It runs when a PR closes, merged or not, and by hand. It goes by what
Alchemy recorded in the staging account, never by the PR's code, so a preview
goes even when its app, or the workflow that made it, has changed or is gone.
One that fails turns the run red. It is tried again when the next PR closes, as
are those of a PR closed with a merge conflict, for which GitHub runs nothing.
Run it by hand before moving staging to another account, or removing it.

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

- The package must be on npm first, so publish a placeholder by hand: a folder
  with only a `package.json` (its name, version `0.0.0-stage` and
  `repository`) and a README, then `npm publish --access public`.
- Set it up at most 2 days before the package's first release. After that
  release it stays. On the command line, signed in to npm:
  `npm trust github <package> --file release.yml --repo pkishorez/monorepo --allow-publish`.
- If it expired, delete it, add it again, and choose **Re-run failed jobs** on
  the release run. Only the packages missing from npm are published.

## Manual runs

For a manual run choose **Verify and ship** and leave **target** at
`checks` or choose one app. Docs, Hybrid and Connect accept `staging`, `demo`
or `pr<N>`, and Auth `staging`. Any branch may go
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
- **`preview.sh`** checks that the PR is still open and the triggering commit
  is current.
- **`clean-previews.mjs`** destroys the previews of closed PRs, through the
  stand-in Stack in `clean-previews.run.ts`.
- **`app-url.sh`** gives the address a Stage serves an app at.
- **`preview-plan.mjs`** lists every published workspace, which a pull request
  and main put on pkg.pr.new, so a package there depends on its siblings
  there. It gives pkg-pr-new the paths, and the build the filters that build
  them and what they depend on.
- **`test-plan.mjs`** splits the workspaces with tests into shards of near
  equal time, slowest first, each to the shard with the least time so far.
  The seconds it weighs them by were measured in CI in January 2027; they
  only balance the shards, and a workspace missing from them still runs, at
  a default weight. One that takes more than twice its seconds gets a warning on
  the run: write the new ones down. A workspace too slow for one shard is run
  in two parts, by the names of its tests, as Connect UI's Flows on a phone are. With `TEST_BASE` it keeps only the workspaces a change
  since then can affect: the ones it touches and those depending on them. A
  change outside every workspace (the lockfile, a root config, these
  scripts) tests them all, except a root Markdown file or a changeset.
- **`test.mjs`** runs one shard. With `--plan` it only says how many
  workspaces there are, so a job can skip its setup, and the filter that
  builds them. Each workspace's report is collected on its own, so reporters
  running at once never append unnamed summaries to the job summary, and a
  failure never stops the rest: every workspace shows in the report. A smoke
  test or an unhandled error can still fail a run whose tests passed.
