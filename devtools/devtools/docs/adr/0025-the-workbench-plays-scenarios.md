# The Workbench plays Scenarios

**Status:** accepted. Amended by
[ADR 0026](./0026-build-what-changed-and-play-together.md): a build runs only when
the code changed, and a group may play its Scenarios together. The copy is gone
since [ADR 0027](./0027-scenarios-play-in-the-worktree.md).

A test on fakes says nothing about real files, downloads, updates or two
versions of an app side by side. Trying those by hand takes a person half an
hour, so it is not done before every push. The Workbench already builds, starts
and opens the real apps; what was missing is a way to write a walkthrough down.

- **A Scenario is code**: one file whose default export is
  `scenario(name, async (run) => …)`, from `@kestack/workbench/scenario`.
  `workbench.ts` names the folder. `run` only does what a person does in the
  Workbench: start, stop, open a browser, change code. The page is Playwright's
  own, so there is nothing new to learn for it.
- **It plays in a copy of the worktree**, a git worktree in DevTools' own
  folder with addresses and data of its own, uncommitted changes included. So a
  Scenario may change code to make an update, and never touches what is running.
  There is one copy for each worktree, kept so the next run builds fast.
- **It starts from nothing.** Every Instance of the copy and its data go before
  each Scenario, so none depends on the one before.
- **One plays at a time, on this computer.** The first that fails ends the run,
  and leaves its apps and browsers open to look at.
- **A step has a name and a picture** of every browser after it. A person who
  reads no code can follow what was proven.
- **DevTools runs them, whoever asks**: the Tests page of a worktree, an agent
  over MCP, or `devtools scenarios` in a terminal. All three see the same run.

## Consequences

- A run takes minutes, so it is not part of a package's `test`.
- It runs on a Mac only, as browsers do.
- The copy takes as much room as one more worktree with its `node_modules`.
- The project's `playwright` must be the version DevTools has, as its `expect`
  reads a page of DevTools' own.
