# Shared modules

A Plugin page runs on its own origin, in the shell Connect serves there
(`src/page.tsx`), with the shell's React, Kabuki, Effect and the rest of
`SHARED_MODULES` from `@kestack/connect-plugin`: one copy of each, so hooks,
contexts, Kabuki's `<Kabuki>` and Effect's services work across the line
between the shell and the page.

## How a page reaches them

- `connect-plugin build` leaves every shared module out of `ui.mjs` and
  writes each import as `connect-shared:<module>` (rollup `output.paths`), a
  specifier nothing else in the file can look like.
- The page runtime, `bootPage` from `@kestack/connect-plugin/page-runtime`,
  fetches `ui.mjs` and `ui.css` where Reach says they are and checks each
  file's sha256. The shell's loaders, `src/plugin-page/shared.ts`, import
  the namespace of each module the page names, keeps it under
  `Symbol.for('@kestack/connect/shared')`, and makes one tiny module per
  shared module, as a `blob:` URL, that re-exports every name of it.
  `linkShared` points each `connect-shared:` import at its blob, and the
  page itself is imported from a `blob:` URL.
- Blob modules and arbitrary export names work in current Chrome, Safari and
  Firefox. An import map was not used: one must be in the page before any
  module loads, Vite's dev server names its modules per build, and adding
  one at run time is not supported everywhere.

## Why some imports carry `?connect-shared`

A namespace import makes the bundler keep every export of a module. Done
plainly, every icon of `lucide-react` and every module of Effect would join
the App's first load, since the App imports those barrels too. In a
production build `shared.ts` imports each barrel (an entry file that only
re-exports) under a second id, `<module>?connect-shared`: the barrel file is
read again, but every module it re-exports from is the same module the App
uses, so instances stay single while the exports the App never touches go to
lazy chunks. Only barrels may be imported this way; React's entries and
`@kestack/connect-plugin/ui` hold code of their own and are imported plainly.
The dev server imports every module plainly, since it serves a pre-bundled
copy per id.

## Why the Worker leaves them out

Only the browser draws a Plugin page, but the Worker also builds the App,
to draw its pages, and its build inlines every dynamic import. With
`shared.ts` in it, the Worker carried every shared module, every lucide icon
and every CodeMirror language: 15.6 MB, whose parse alone went past
Cloudflare's startup CPU limit, so a deploy failed with "Script startup
exceeded CPU time limit". So `shared.ts` is imported only by the shell's
browser entry, `src/page.tsx`, which the Worker never imports: the page
server reads only the entry's file names, from `virtual:plugin-page/build`.

## What it still costs

A module the App already loads is loaded whole for a page, so Effect's
modules the App uses only in part (`Schema`, `Stream`, `RpcClient`…) are
whole in the first load. Measured on this build: 894 kB gzip without the
shared map, 948 kB with every shared module but Effect, 1148 kB with all of
them.
