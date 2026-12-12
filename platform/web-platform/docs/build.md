# Building and testing the package

How `vite.config.ts` builds and tests web-platform, and why.

## Build

- **One file per module.** `dist` keeps every module as its own file, as
  in `src`, so each subpath an app imports loads only what it uses.
- **Declaration maps** send Go to Definition to the source, not to the
  `.d.ts`.
- **A file imported with `?url` stays an import,** for the app's bundler
  to ship. So do `virtual:` and `node:` modules.
- **The new UI's stylesheets are generated** from their TypeScript, one per
  foundation, by `pnpm generate`. `pnpm build` runs it before it packs. See
  [decisions.md](../src/ui/foundations/decisions.md).

## Source in development

Cosmos reads every workspace package, this one too, from its `src`, as an
app does under `vite dev`. So the examples import the package by its name,
through the `@kestack/source` export condition.

## Tests

A test runs in Node or in a DOM, by its file name:

| File             | Runs in |
| ---------------- | ------- |
| `*.test.ts`      | Node    |
| `*.test.tsx`     | jsdom   |
| `*.dom.test.ts`  | jsdom   |
| `*.ssr.test.tsx` | Node    |

A `.tsx` test renders React, so it needs a DOM; a server render needs none.
A `.ts` test that touches the page, such as a script run in the head, is
named `.dom.test.ts`.

A test that needs the page at another address, such as a host inside a
site, moves jsdom there with `jsdom.reconfigure({ url })` before it runs.
