# foundation

The pieces with no opinions about the app. Each one is useful in a project
that is not kestack, and `platform/` and `apps/` are built on them.

## What is here

- `kabuki/`: `@kestack/kabuki`. An app as one tree of Actors on Effect,
  drawn by React, or by another renderer. The Toolkits and everything above build on it. Its words
  are in [kabuki/CONTEXT.md](kabuki/CONTEXT.md).
- `toolkits/`: one area of an app each: data, RPC, auth, AI and films. Read
  [toolkits/AGENTS.md](toolkits/AGENTS.md).
- `web/`: small pieces for the web, each standing alone: `use-gesture`
  (touch gestures for React), `use-effect-ts` (React hooks for Effect),
  `dune` (HTML drawn into a canvas through shaders) and `opfs-files` (raw
  files in the browser's private file system).

## What belongs here

Code that makes no choice for a kestack app. If it picks a Theme, a
Backend, a sign-in or a screen for the app, it belongs in `platform/`.

## Dependencies

- Imports only `foundation/` and npm. Never `platform/`, `apps/` or
  `devtools/`.
- `kabuki/` imports nothing here.
- `toolkits/` may import `kabuki/`. Nothing else here imports a Toolkit.
- Each package in `web/` imports nothing here.

## Rules

- These packages are published, except `opfs-files`. A change to an export
  is a change for every user: say it in the changeset.
- `kabuki`, `use-gesture`, `use-effect-ts` and `dune` each keep their own
  version. `use-effect-ts` keeps its unscoped name.
- A package here has its own `CONTEXT.md` when it has its own words. Use
  them.
