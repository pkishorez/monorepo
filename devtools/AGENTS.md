# devtools

Tools for working on the code, beside the stack: to write it, check it and
see it run.

## What is here

- `devtools/`: `@kestack/devtools`, the local DevTools server and app. It
  hosts the tools below: Lotel for traces and logs, Monoverse for the
  repo's architecture, and Kabuki for live Kabuki apps. Its words are in
  [devtools/CONTEXT.md](devtools/CONTEXT.md).
- `monoverse/`: `@kestack/monoverse`, the rules this repo's code follows.
  The folder rules each package's `monoverse.json` names, checked by
  `pnpm lint:monoverse`, and the oxlint rules every file follows.
- `kabuki/`: `@kestack/devtools-kabuki`, the Kabuki Inspector. A running
  Kabuki app answers its ten calls, in the page or through the DevTools
  server.
- `tracer/`: `@kestack/effect-tracer`, in-process recording and OTLP export
  for Effect traces and logs.

## What belongs here

Code that helps write, check or inspect code. A piece an app needs to do
its own job belongs in `platform/` or `foundation/`.

## Dependencies

- May import `platform/` and `foundation/`. Never `apps/`.
- `monoverse/` imports nothing in this repo. Every package uses it to lint,
  so it must stay at the bottom.
- `devtools/` uses the other three.
- An app may use `kabuki/` to draw the Inspector: Hybrid in its dock, and
  Docs in its live demos.

## Rules

- DevTools is a Kabuki app. Before changing it, use the
  `kabuki-guidelines` skill.
- `pnpm -F @kestack/devtools dev:fake` serves Monoverse on its fakes at
  `http://127.0.0.1:14700/fake.html`, where `devtools kabuki --shots` takes
  its pictures.
- A change to the rules in `monoverse/` changes every package's lint. Run
  `pnpm lint` at the root, not only Monoverse's own tests.
- `devtools` and `effect-tracer` release in one version.
