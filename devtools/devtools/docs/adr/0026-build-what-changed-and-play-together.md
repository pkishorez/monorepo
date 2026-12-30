# Build only what changed, and play together

**Status:** accepted. Amends [ADR 0025](./0025-the-workbench-plays-scenarios.md).
Amended by [ADR 0027](./0027-scenarios-play-in-the-worktree.md): every group plays
together, on the worktree's own apps, and by
[ADR 0029](./0029-a-play-builds-each-app-once.md): a play builds each app once.
And by [ADR 0031](./0031-scenarios-share-browsers-and-setups.md): apps are built at
the same time.

The six Scenarios of the samples took more than three minutes. Nearly all of it
was building the same code again, and starting the same apps from nothing, six
times over. Walkthroughs that slow are not played.

- **A build runs only when the code changed.** Each worktree keeps the git tree
  its apps were built from, what is not committed included. An app built from the
  same tree is started at once. A build that fails is not kept.
- **"Build and start" always builds.** It is for what git does not see, such as a
  dependency changed by hand. The same choice is there for Scenarios.
- **Scenarios belong to a group of apps**, as the apps do. A person looks for
  Connect's tests beside Connect, not under every app of the worktree.
- **A group may say `together`.** Its Scenarios play at the same time on one set of
  running apps, which stay up. While the code is the same, the next play uses
  them as they are.
- **Together costs the empty start, so each brings its own people.** A Scenario
  signs in as people nobody else uses, and counts on nothing it did not make. A
  browser it opens always starts with nothing stored. It may not edit code or
  stop an app: the others are using them.

## Considered

- **Every group together.** Connect's Scenarios change the code, stop Computers and
  look at a device with nothing on it. They need the apps to themselves.
- **A copy for each Scenario, at the same time.** Nothing to share, but each needs
  a worktree with its own `node_modules`, and builds everything again.
- **Knowing which files each app is built from.** It would build less after a small
  change, but every project would have to keep that list right.

## Consequences

- Any change to the code builds every app again at its next start.
- One that fails in a `together` group lets the others finish.
- What a `together` group made stays in the copy until its code changes.
