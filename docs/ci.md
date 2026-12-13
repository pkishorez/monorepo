# Verify and ship

[Verify and ship](../.github/workflows/release.yml) owns the graph for a
pull request, a push to main and a manual run. The release job stays in
this file so the publishing workflow keeps its identity.

```text
Plan ─┬─ Previews (Connect, Docs, Hybrid, packages) and PR Auth plan
      ├─ Lint ─────┐
      └─ Test ─────┴─ Checks ─┬─ Production Docs and Hybrid
                              ├─ Production Auth plan → environment → deploy
                              ├─ Changesets on main
                              └─ Connect production when enabled
```

Each selected preview can start as soon as planning finishes. Lint and
tests run alongside previews. A failure blocks merging through the required
check and leaves the preview available for debugging. Production deployments
and package releases require passing checks, including manual production deploys.

Tests use two groups of affected workspaces on a PR and four groups of
all workspaces on main. Each group runs its workspaces in sequence.
The runner for each job gets its own checkout and uses the common pnpm
store cache. Jobs wait through GitHub dependencies without polling.
The required check is still named `Checks`.

Only same-repository PRs outside the Changesets release branch can
preview. Closing a PR triggers separate cleanup workflows. Deployment
and cleanup share a lock per app and stage. A newer PR update replaces
the older run. Main keeps the running push and the newest pending push.
The plan compares against the last successful production run to include
missed changes. The first unified push checks every app for deployment.
Connect production requires `CONNECT_PROD_DEPLOYS=on`. It runs alongside
Changesets and checks that the expected CLI is npm's latest version, installs
and runs. A pending CLI changeset blocks deployment. Each bundled plug-in's
build hash must match the newest entry in its own `releases.json`. Previews
serve the current builds directly without requiring release entries.

For a manual run choose **Verify and ship** and leave **target** at
`checks` or choose one app. Docs and Hybrid accept `demo`, `pr<N>` or
`prod`. Connect accepts `pr<N>` or `prod`. Auth accepts only `prod`.
Select main for production. Manual runs never publish packages.

## Scripts

- **`pipeline.mjs`** selects apps and test groups from the event and
  affected workspaces. **`checks-scope.mjs`** skips lint and tests for
  changeset and changelog only PRs.
- **`preview.sh`** registers app previews for cleanup and checks that
  the PR is still open and the triggering commit is current.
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
