# Scenarios clean up after themselves

**Status:** accepted. Amends [ADR 0027](./0027-scenarios-play-in-the-worktree.md)

Every app a Scenario started kept running, and a failed one also left its browsers
and Computers. Nobody could tell what was still needed, and it took gigabytes.

- **An Instance keeps who needs it.** One that a Scenario started lists the plays,
  Setups and Scenarios that use it. It goes when the last of them has ended.
- **An app that has one Instance is for the whole play of its group**, so it is
  started once. One with many is for the Setup or Scenario that added it.
- **It ends in one way**, whether the Scenarios passed, failed or were stopped.
  When DevTools itself was stopped halfway, it clears what is left as it starts.
- **An Instance a Scenario added is deleted, with its data.** Its data stays when it
  was there before, since two ways of an app may share a folder.
- **What a person runs is theirs.** Scenarios use it, and never stop or delete it.
- **What a Scenario uses can't be stopped, restarted or deleted**, whoever started
  it, nor can its browsers be closed. DevTools says at once that tests are using it,
  and offers to stop them.
- **"Play and keep open" leaves everything**, and hands it to the person.

## Considered

- **Leaving what a failed Scenario used.** Its pictures, steps and log say enough
  most of the time, and for the rest there is **Play and keep open**.
- **Keeping apps up for the next play.** It saves about fifteen seconds, and leaves
  things running that nobody asked for.

## Consequences

- Every play starts its apps again. What was built stays, so it doesn't build again.
- An Instance from before this decision counts as a person's.
