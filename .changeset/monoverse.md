---
'@kestack/monoverse': patch
---

A new package, first released: the rules this monorepo's code follows. The folder rules a package's `monoverse.json` names are checked by the `monoverse lint` CLI and by DevTools' Monoverse with one engine, and the oxlint rules every file follows ship beside them.

**Minor**

- `monoverse.json`, beside a package's `package.json`: `sourceRoots`, the folders checked; `ignore`, the files skipped; either a `preset`, `"default"` or `"kabuki"`, or the package's own `rules`; and `exceptions` and `restrictions`, each a `from` glob, a `to` glob and a `reason`. A package without one is not checked. Its JSON Schema ships as `@kestack/monoverse/schema.json`.
- The imports rule: a file imports any file in its own module, the index file of any module below it, or, beside or above it, only a door's index file. Imports are followed as TypeScript and Node follow them: relative paths, tsconfig `paths`, package.json `imports` and a package naming itself. An import into another package is not judged.
- The contracts rule: the contract folders it requires exist, and a contract exports only `Context.Service` and error classes as values, everything else as types.
- The `kabuki` preset treats `stories/` as a tree beside the Actor tree: a `stories/` folder imports the index file of the Actor that holds it and the `stories/index.ts` of any Actor below that one, and no other file beside or above it that a door does not open; `rules.imports.trees` names such folders in a package's own rules.
- The `kabuki` preset's doors include `server/db`, a server's one table and its entities, and `mcp/*/contract`, an MCP Toolkit's tools, for that server only.
- `exceptions` let through an import the imports rule refuses; `restrictions` refuse more, by path or by package name (`"react"` covers `react/jsx-runtime`), and no exception lifts one. An exception that lets nothing through, a restriction that covers no checked file, and a broken `monoverse.json` are each reported once, on the `monoverse.json`.
- `monoverse lint [--staged]`: inside a package, checks that package; elsewhere in a repository, every workspace package with a `monoverse.json`; with `--staged`, only those holding a staged file. Prints `path:line:col  message` grouped by package, and exits 1 on any problem.
- `@kestack/monoverse`: `openProject` and `checkProject`, the same check for a tool that knows a folder and its files, with each file's resolved imports; `parseConfig`, `presets`, `isChecked`, `matches` and the folder helpers. A checked package also reports `excepted`, each import a door or an exception lets through and which one, and `doors`, every door folder that holds a checked file.
- `@kestack/monoverse/oxlint`: an oxlint JS plugin, `monoverse`, and `rules`, every oxlint rule this monorepo turns on, to spread into a lint config. `@oxlint/plugins` is an optional peer.
- `monoverse/no-comments` reports every comment except those tools read (`oxlint-disable…` with a reason after `--`, `@ts-expect-error`, `/// <reference>`, bundler hints, a shebang). `monoverse/no-star` reports `import * as` and `export *` of the package's own files. `monoverse/values-before-types` keeps an index file's value exports before its type exports. `rules` also turns on `typescript/ban-ts-comment`, `unicorn/no-abusive-eslint-disable` and `react/jsx-no-comment-textnodes`.

**Patch**

- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo, and the `monoverse` command runs its source when the source sits beside it.
