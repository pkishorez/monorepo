# A published package ships its source, with maps

Every package's `exports` lists `@kestack/source` first, pointing at `src`
([ADR 0017](0017-dev-reads-every-workspace-package-from-source.md)). Most
packages published only `dist`, so the condition pointed at files that were
not there. The Web Platform's `app()` turns the condition on under
`vite dev` for every package, and an app outside this monorepo could not
resolve kabuki, the Toolkits, use-gesture or devtools-kabuki in dev. Bexify
had to strip the condition itself.

Now every published package ships `src` beside `dist`, as web-platform and
std-toolkit already did, and `dist` carries a source map for every file and
a declaration map for every `.d.ts`:

- The condition resolves wherever the package is installed. An app on the
  Web Platform reads a package's source under `vite dev`, as this monorepo
  does, and its `dist` in a build.
- An editor's go-to-definition, and an agent reading `node_modules`, land
  in the TypeScript as it was written, not in compiled JavaScript or a
  `.d.ts`. A stack trace maps back to it.
- Tests are left out of the package: `files` excludes `tests/`,
  `__tests__/` and `*.test.ts(x)`.
- `.github/scripts/published-files.test.mjs` fails when an export points
  into a folder the package does not ship.

## Considered Options

- **Take the condition out when packing**, with a pnpm `beforePacking`
  hook: rejected. An app would read `dist` in dev, editors would land in
  `.d.ts` files, and the declaration maps already built would point at
  files not shipped.
- **`publishConfig.exports`**: rejected. Every `exports` would be written
  twice.
- **Ship maps with `sourcesContent` instead of `src`**: rejected. A map
  shows the source in a debugger, but go-to-definition needs the files.

## Consequences

- A package is about twice the size it was.
- An app outside this monorepo runs a package's source in dev and its
  `dist` in a build, as this monorepo does. A door whose `dist` is more
  than its source compiled differs there too: auth-toolkit's `/worker`
  from source needs `/worker/vite` to serve its pages, as `apps/auth` does.
- `/worker/vite` is published, as source.
