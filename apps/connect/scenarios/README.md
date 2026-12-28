# @kestack/connect-scenarios

Walkthroughs of the real Connect, played by DevTools' Workbench

## Big picture

Each Scenario uses Connect as a person does: the built apps, a real Launcher, a
real browser, real files and downloads. Each signs in as a person of its own with
a Computer of its own, on the apps that run in your worktree, so they all play at
the same time and touch nothing of yours.

What goes wrong, and moments that are hard to cause, are Scenes of the
[fake world](../world/README.md), which the last Scenario plays. Which test goes
where is in [AGENTS.md](../AGENTS.md#tests).

| Scenario                                          | What it proves                                                          |
| ------------------------------------------------- | ----------------------------------------------------------------------- |
| [First time](src/first-time.ts)                   | from signed out to a Computer connected                                 |
| [Add an App](src/add-an-app.ts)                   | an App runs, and its files and data are on the Computer                 |
| [Open again](src/open-again.ts)                   | what was downloaded once is not downloaded again                        |
| [Two Computers](src/two-computers.ts)             | a second one joins, goes away without harm to the first, and comes back |
| [Sign out](src/sign-out.ts)                       | nothing is left on this device                                          |
| [What goes wrong, on a fake world](src/scenes.ts) | every Scene of the fake world                                           |

They do not cover an update, which needs an older release to start from: CI's
`upgrade` job plays that. Nor do they cover the real Google, the tunnel that reaches a Computer from
outside, or the real bucket: a Scenario runs on one Mac, with the fake Google.

## Usage

### Play them

In DevTools: **Workbench**, this worktree, **Tests** under `connect`. Or, with
DevTools running:

```sh
pnpm -F @kestack/connect-scenarios play connect         # every one
pnpm -F @kestack/connect-scenarios play add-an-app      # by the names of the files
```

- An agent plays them with `workbench_scenario_play`.
- One that fails leaves its browsers and its Computers open to look at, until it
  plays again.
- What you have not committed is played too.
- The pictures and the log are in `.workbench/scenarios/<name>/`.

### Write one

A file in `src/` whose default export is a `scenario`. What it can do is in
[@kestack/workbench](../../../devtools/workbench/README.md#write-a-scenario).

- What two of them do goes in `src/shared/`.
- A step is one thing a person does and what they then see. Its name is what
  the picture shows.
- It also checks what the screen cannot show: files on the Computer, what was
  downloaded, how often something started.
- It signs in as a `newPerson`, since others play at the same time.
- What a page shows may be its own kept copy. To prove something is on the
  Computer, open a second browser.
- Before it counts, break the code on purpose and see it fail.
