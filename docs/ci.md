# CI scripts

The workflows in `.github/workflows` call small scripts in `.github/scripts`.
What each one decides, and why:

- **`checks-passed.mjs`** waits until `test:monorepo` has finished on a commit
  and fails unless it passed, so a deploy or a release only runs after the
  tests. Given a pull request, it also fails once that pull request is closed:
  a preview made after then would outlive its cleanup.
- **`checks-scope.mjs`** tells a pull request's checks whether anything they
  read changed (`needed` in `$GITHUB_OUTPUT`). Changesets and changelogs
  never change a check's result. Any other event checks everything.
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
