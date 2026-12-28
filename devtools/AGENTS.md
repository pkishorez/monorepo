# devtools

Tools for working on the code, beside the stack: to write it, check it and
see it run.

## What is here

- `devtools/`: `@kestack/devtools`, the local DevTools server and app. It
  hosts Kabuki Sessions: it lists the Kabuki apps open now, places the
  Kabuki Inspector for each, and serves Kabuki's MCP tools. Its words are in
  [devtools/CONTEXT.md](devtools/CONTEXT.md).
- `monoverse/`: `@kestack/monoverse`, the rules this repo's code follows.
  Who may import what, as each package's `monoverse.json` says, checked by
  `pnpm lint:monoverse`, and the oxlint rules every file follows.
- `kabuki/`: `@kestack/devtools-kabuki`, the DevTools Overlay and Inspector of Kabuki apps. A running
  Kabuki app answers its calls, in the page or through the DevTools
  server.
- `workbench/`: `@kestack/workbench`, the `app()` and `workbench()` a
  project writes its `workbench.ts` with, and the Schema DevTools' Workbench
  reads it by. Its words are in [workbench/CONTEXT.md](workbench/CONTEXT.md).
- `samples/`: `@kestack/samples`, small real apps that sign in with auth-toolkit
  in every way there is, for the Workbench to run and Scenarios to check. Never
  deployed.

## What belongs here

Code that helps write, check or inspect code. A piece an app needs to do
its own job belongs in `platform/` or `foundation/`.

## Dependencies

- May import `platform/` and `foundation/`. Never `apps/`.
- `monoverse/` imports nothing in this repo. Every package uses it to lint,
  so it must stay at the bottom.
- `devtools/` uses the other two.
- An app may use `kabuki/` to draw DevTools: the Overlay in Hybrid, and
  the Inspector in Docs' live demos; and to connect a program to DevTools, as
  Connect's Launcher does.

## Rules

- DevTools is a Kabuki app. Before changing it, use the
  `kabuki-guidelines` skill.
- A change to the rules in `monoverse/` changes every package's lint. Run
  `pnpm lint` at the root, not only Monoverse's own tests.
- `devtools`, `devtools-kabuki` and `workbench` release in one version.
