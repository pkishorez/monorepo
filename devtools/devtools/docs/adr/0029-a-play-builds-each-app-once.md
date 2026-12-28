# A play builds each app once

**Status:** accepted. Amends [ADR 0026](./0026-build-what-changed-and-play-together.md)
and [ADR 0027](./0027-scenarios-play-in-the-worktree.md)

Playing all of Connect's Scenarios took 23 minutes, most of it building. Every
start asked whether any file of the worktree had changed since the last one, so a
file saved during a play built and started everything again for the next Section.
And each Launcher a Scenario adds was built anew, since its data folder was part
of what its build was made from.

- **A play is judged by the code as it was when it was asked for.** An app that
  runs that code, or was started since, is left as it is for the whole play. What
  is saved meanwhile counts for the next play.
- **An app is built at most once in a play**, also when asked to build again.
- **Instances of one app share a build.** The port, the address and the data
  folder are given to the command only, never to the build.

## Considered

- **Building every app before the first Scenario.** Most plays are of a few
  Scenarios, which need a few of the apps, and nothing says which.
- **A copy of the code for each play.** Then no save could reach it, but it is the
  second worktree [ADR 0027](./0027-scenarios-play-in-the-worktree.md) took away.

## Consequences

- An app first built during a play, after a file was saved, has that change.
- A build can't know its own app's address.
