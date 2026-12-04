# Development reads every workspace package from its source, through the `@kestack/source` condition

`pnpm dev` used to build every workspace package an app depends on before
it started, and one change in a toolkit meant building again. Now every
package's `exports` lists a `@kestack/source` condition first, pointing at
`src`, before the `types` and `default` that point at `dist`. Development,
type checking and tests ask for that condition and use the TypeScript as
it is; a production build, a deploy and a published package never ask for
it, so they read `dist` as before. It changes only where the same code is
loaded from, never which code runs, unlike the `kestack-fake-auth`
condition ADR 0015 removed.

This is the custom-conditions approach Colin McDonnell recommends in
"Live types in a TypeScript monorepo" and Nx generates by default. Each
tool is told the condition once:

- **TypeScript**: `customConditions` in the root `tsconfig.base.json`,
  which every package's `tsconfig.json` extends. A package's type check
  therefore reads its dependencies' source, so the base holds every
  setting that decides how a file is checked (strictness,
  `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `jsx`, `lib`,
  `moduleResolution: bundler`); a package sets only what it runs on
  (`types`, `target`, its files). A `tsconfig.build.json` turns the
  condition off, reads its dependencies' `.d.ts`, and keeps `nodenext`
  for a package Node runs, so its `dist` still has every extension.
- **Node**: `NODE_OPTIONS='--conditions=@kestack/source --import=tsx'` in
  each `dev` script, so `tsx`, Alchemy's `alchemy.run.ts` and Vite's config
  load workspace source, `.tsx` included. `TSX_TSCONFIG_PATH` points `tsx`
  at the root `tsconfig.json`, which covers every file, because `tsx`
  applies a tsconfig only to the files it includes.
- **Vite**: the Web Platform's `app()` adds it to every environment under
  `vite dev`.
- **Workers**: the Web Platform's `backend()` adds it to the bundle under
  `alchemy dev`.
- **Vitest**: every package's `vitest.config.ts` merges `source` from the
  root `vitest.shared.ts`.

## Considered Options

- **`exports` at `src`, swapped to `dist` by `publishConfig` on publish**:
  rejected. Every tool, a production build included, would then read
  TypeScript whose imports end in `.js`, which plain Node cannot run.
- **TypeScript project references**: rejected for now, as McDonnell does
  for a repository this size; they do not reach runtime resolution and
  must be repeated in every package. One shared base gives the same
  settings everywhere without them.
- **Types from `dist` while running from source**: rejected. A type check
  would still need its dependencies built first.
- **A generic name such as `source` or `development`**: rejected. A
  dependency that uses the same name would be resolved to its source too;
  Nx moved off `development` for that reason.

## Consequences

- A type error in a package fails the type check of every package that
  uses it, as it is checked as part of each.
- A door whose `dist` is more than its source compiled still gets a source
  twin. auth-toolkit's `/worker` carries its pages bundled, so from source
  it pairs the Auth Worker with Kabuki Start's server entry instead, and
  `apps/auth` runs under `alchemy dev` as a Vite Worker whose Vite serves
  the pages with `pages()` from `/worker/vite`. A deploy still bundles the
  built door.
- Vite's default config loader resolves a `vite.config.ts`'s imports with
  the `node` condition alone, so it reads a workspace package's `dist`. A
  door meant only for a config, as `/worker/vite`, points its `default` at
  `src` too.
- A workspace command a script runs, `laymos` or `monoverse`, runs its
  source through `tsx` with the condition when its source is beside it, and
  its `dist` once published.
- CSS a package publishes from `src` is exported from `src` outright.
- A build still needs its dependencies' `dist`, since it reads their
  `.d.ts`.
