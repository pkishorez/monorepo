# Scenarios share browsers and Setups

**Status:** accepted. Amends
[ADR 0026](./0026-build-what-changed-and-play-together.md),
[ADR 0027](./0027-scenarios-play-in-the-worktree.md) and
[ADR 0030](./0030-a-browser-is-chrome-or-safari.md)

Playing every Scenario took two and a half minutes. Each opened browsers of its
own, and each signed a person in and connected a Computer before it came to what
it proves.

- **A Setup is played once for all that are after it.** `setup()` does what several
  Scenarios need first, and what it returns goes to each of them. A Setup may be
  after another.
- **A Setup closes its browsers as it ends.** What it hands on is a person and
  apps, never a page, so no Scenario sees what another did on a screen.
- **`isAlone` is for a Scenario that changes what its Setups made**, such as by
  signing out everywhere. Its Setups are played for it alone. `--clean` does so
  for all, one after another, to prove that none needs another.
- **Scenarios share one Chrome**, each in a clean window with a sign-in of its own.
  It closes a minute after its last window.
- **Every app is built at the same time**, and only what has no address waits for
  the apps it uses.

## Considered

- **Setups as folders inside folders.** A Scenario's place would then say what it
  is after, but the Sections already say where it is in the story.
- **One Safari for all.** WebKit gives a clean window no private files, and Connect
  keeps its data there. Each Safari is a browser of its own.

## Consequences

- Builds of two apps may run at once, so a build writes only where no other does.
- A Setup that fails, fails every Scenario after it.
