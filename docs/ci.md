# Verify and ship

[Verify and ship](../.github/workflows/release.yml) owns the graph for a
pull request, a push to main and a manual run. The release job stays in
this file so the publishing workflow keeps its identity.

```text
Plan ─┬─ Previews on a PR, staging on main, and a PR's production Auth plan
      ├─ Lint ─────┐
      └─ Test ─────┴─ Checks ─┬─ Changesets on main
                              └─ Production, when shipped by hand
```

Each selected preview can start as soon as planning finishes. Lint and
tests run alongside previews. A failure blocks merging through the required
check and leaves the preview available for debugging. A failed preview or
staging deploy fails `Checks` too. Package releases require passing checks.

## Staging and the ship button

A push to main never changes production. It deploys staging, at
`<app>.kestack.dev`, the domain previews are on as `pr<N>-<app>.kestack.dev`.
Both sign in through `auth.kestack.dev`, whose accounts and cookies are apart
from production's. Why is in
[ADR 0024](adr/0024-main-deploys-staging-and-production-ships-by-hand.md).

To ship, open **Verify and ship** in Actions, choose **Run workflow** on
main, target `everything` (or one app) and stage `prod`; or:

```sh
gh workflow run release.yml --ref main -f target=everything -f stage=prod
```

It ships main's newest commit, and refuses one whose own run on main did not
pass, so nothing ships that staging does not run. Auth then waits for
approval on the `auth-production` environment; the other apps do not wait
for it.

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
Shipping Connect checks that the expected CLI is npm's latest version, installs
and runs. A pending CLI changeset blocks deployment. Each bundled plug-in's
build hash must match the newest entry in its own `releases.json`. Previews
and staging serve the current builds directly without requiring release entries.

For a manual run choose **Verify and ship** and leave **target** at
`checks` or choose what to deploy. Docs and Hybrid accept `staging`,
`demo`, `pr<N>` or `prod`, and Connect the same but `demo`. Auth and
`everything` accept `staging` or `prod`. Any branch may go to staging, until
main's next push replaces it. Manual runs never publish packages.

## Scripts

- **`pipeline.mjs`** selects apps and test groups from the event and
  affected workspaces. **`checks-scope.mjs`** skips lint and tests for
  changeset and changelog only PRs.
- **`preview.sh`** registers app previews for cleanup and checks that
  the PR is still open and the triggering commit is current.
- **`app-url.sh`** gives the address a Stage serves an app at.
- **`preview-plan.mjs`** picks the published workspaces a pull request
  previews on pkg.pr.new: the ones it changes, and every one depending on
  them, so a preview depends on its siblings' previews. `PREVIEW_BASE` is the
  pull request's base commit. It gives pkg-pr-new the paths, and the build
  the filters that build them and what they depend on.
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
