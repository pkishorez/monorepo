# Development reads every workspace package from its source, through the `@kestack/source` condition

`pnpm dev` used to build every workspace package an app depends on before
it started, and one change in a toolkit meant building again. Now every
package's `exports` lists a `@kestack/source` condition first, pointing at
`src`, before the `types` and `default` that point at `dist`. Development
asks for that condition and runs the TypeScript as it is; a production
build, a deploy and a published package never ask for it, so they read
`dist` as before. It changes only where the same code is loaded from, never
which code runs, unlike the `kestack-fake-auth` condition ADR 0015 removed.

This is the custom-conditions approach Colin McDonnell recommends in
"Live types in a TypeScript monorepo" and Nx generates by default. Each
tool that runs development is told the condition once:

- **Node**: `NODE_OPTIONS='--conditions=@kestack/source --import=tsx'` in
  each `dev` script, so `tsx`, Alchemy's `alchemy.run.ts` and Vite's config
  load workspace source, `.tsx` included.
- **Vite**: the Web Platform's `app()` adds it to every environment under
  `vite dev`.
- **Workers**: the Web Platform's `backend()` adds it to the bundle under
  `alchemy dev`.

## Considered Options

- **`exports` at `src`, swapped to `dist` by `publishConfig` on publish**:
  rejected. Every tool, a production build included, would then read
  TypeScript whose imports end in `.js`, which plain Node cannot run.
- **TypeScript project references**: rejected for now, as McDonnell does
  for a repository this size; they do not reach runtime resolution and
  must be repeated in every package.
- **A generic name such as `source` or `development`**: rejected. A
  dependency that uses the same name would be resolved to its source too;
  Nx moved off `development` for that reason.

## Consequences

- A package with output that is not its source compiled keeps that export
  on `dist`: auth-toolkit's `/worker`, which carries its bundled pages, so
  `apps/auth`'s `dev` still builds first.
- CSS a package publishes from `src` is exported from `src` outright.
- Builds still need their dependencies' `dist`, since a build reads their
  `.d.ts`.
