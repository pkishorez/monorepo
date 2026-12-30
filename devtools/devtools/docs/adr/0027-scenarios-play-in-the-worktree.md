# Scenarios play in the worktree

**Status:** accepted. Amends [ADR 0025](./0025-the-workbench-plays-scenarios.md)
and [ADR 0026](./0026-build-what-changed-and-play-together.md).
Amended by [ADR 0029](./0029-a-play-builds-each-app-once.md): a play builds each app once.
Amended by [ADR 0031](./0031-scenarios-share-browsers-and-setups.md), Scenarios share
what they do first, and [ADR 0032](./0032-scenarios-clean-up-after-themselves.md):
nothing they start stays, also when one fails.

Scenarios played in a second worktree that DevTools made and kept. It existed so
that a Scenario could edit code to make an update, and start from nothing. It
took gigabytes, built everything twice, and showed up as a second running
worktree nobody asked for. Editing code was also the wrong way to make an
update: a real one goes from what was released to what is new.

- **They play on the running apps of the worktree.** There is no copy.
- **An app is started again only when it runs older code.** Each Instance keeps the
  git tree it was started from. The same tree is left as it is, and so is one
  started since the play began, so a file saved during a play disturbs nobody.
- **What a Scenario adds is its own**, and carries its name: browsers, and Instances
  of an app with many. They go once it passes. When it fails they stay to look
  at, until it plays again. It can stop nothing else, so what a person runs is safe.
- **Its browsers store in a folder of their own**, so a person's sign-in is kept.
- **Every group plays its Scenarios at the same time.** None starts from nothing,
  so each makes up the people it signs in as. `together` and `prepare` are gone.
- **A failure ends nothing.** The other Scenarios and groups play on.
- **A Scenario cannot change code.** `run.edit` is gone.

## Considered

- **Keeping the copy for updates only.** One more worktree for two Scenarios that
  proved an edited text, not a release.
- **Data of its own for each play.** It would need every app started a second time
  beside the running one, at other addresses.

## Consequences

- No Scenario updates Connect until there are real old releases to update from.
  CI's `upgrade` job still plays an update on a real Launcher.
- People made up by Scenarios stay in the worktree's own test data.
- An app that runs another way than its first is not touched: the Scenarios that
  need it fail and say which way to start.
