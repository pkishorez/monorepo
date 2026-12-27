# @kestack/connect-scenarios

Walkthroughs of the real Connect, each played by DevTools' Workbench from nothing

## Big picture

Each Scenario uses Connect as a person does: the built apps, a real Launcher, a
real browser, real files and downloads. It starts from nothing, in a copy of the
code with data and addresses of its own, so it never touches what you are
running. If they all pass, the things people do with Connect work.

What goes wrong, and moments that are hard to cause, are Scenes of the
[fake world](../world/README.md), which the last Scenario plays. Which test goes
where is in [AGENTS.md](../AGENTS.md#tests).

| Scenario                                          | What it proves                                                                |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| [First time](src/first-time.ts)                   | from signed out to a Computer connected                                       |
| [Add an App](src/add-an-app.ts)                   | an App runs, and its files and data are on the Computer                       |
| [Open again](src/open-again.ts)                   | what was downloaded once is not downloaded again                              |
| [Update an App](src/update-an-app.ts)             | nothing changes until Update; then the App is new and its data is still there |
| [Update Connect](src/update-connect.ts)           | the same for Connect, on the page and on the Computer                         |
| [Two Computers](src/two-computers.ts)             | a second one joins, goes away without harm to the first, and comes back       |
| [Sign out](src/sign-out.ts)                       | nothing is left on this device                                                |
| [What goes wrong, on a fake world](src/scenes.ts) | every Scene of the fake world                                                 |

They do not cover the real Google, the tunnel that reaches a Computer from
outside, or the real bucket: a Scenario runs on one Mac, with the fake Google.

## Usage

### Play them

In DevTools: **Workbench**, this worktree, **Tests**. Or, with DevTools running:

```sh
pnpm -F @kestack/connect-scenarios play                 # every one
pnpm -F @kestack/connect-scenarios play update-an-app   # by the names of the files
```

- An agent plays them with `workbench_scenario_play`.
- They play one at a time, and the first that fails ends the run. Its apps and
  browsers stay open in the copy, to look at.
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
- Match a count with `words`, which is exact: "2 Computers online" is also inside
  "1 of 2 Computers online".
- What a page shows may be its own kept copy. To prove something is on the
  Computer, open a second browser, as `seesTodosElsewhere` does.
- Before it counts, break the code on purpose and see it fail.
