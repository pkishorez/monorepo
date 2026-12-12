# @kestack/monoverse

## 0.0.1

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - A new package, released for the first time. It holds the rules this monorepo's code follows. The folder rules named in a package's `monoverse.json` are checked by the `monoverse lint` CLI and by DevTools' Monoverse, using one engine. The oxlint rules every file follows ship beside them.

  **Minor**

  - `monoverse.json` sits beside a package's `package.json`. A package without one is not checked.
  - In `monoverse.json`, `sourceRoots` lists the folders checked, and `ignore` lists the files skipped.
  - Set either a `preset` (`"default"` or `"kabuki"`) or the package's own `rules`.
  - `exceptions` and `restrictions` each take a `from` glob, a `to` glob and a `reason`.
  - Its JSON Schema ships as `@kestack/monoverse/schema.json`.
  - The imports rule: a file may import any file in its own module, and the index file of any module below it. Beside or above it, it may import only a door's index file.
  - Imports are followed as TypeScript and Node follow them: relative paths, tsconfig `paths`, package.json `imports` and a package naming itself.
  - An import into another package is not judged.
  - The contracts rule: the required contract folders must exist.
  - A contract exports only `Context.Service` and error classes as values, and everything else as types.
  - The `kabuki` preset treats `stories/` as a tree beside the Actor tree.
  - A `stories/` folder may import the index file of the Actor that holds it, and the `stories/index.ts` of any Actor below that one. It may not import any other file beside or above it unless a door opens it.
  - `rules.imports.trees` names such folders in a package's own rules.
  - The `kabuki` preset's doors include `server/db`, a server's one table and its entities.
  - They also include `mcp/*/contract`, an MCP Toolkit's tools, for that server only.
  - `exceptions` let through an import the imports rule refuses.
  - `restrictions` refuse more imports, by path or by package name. `"react"` covers `react/jsx-runtime`. No exception lifts a restriction.
  - Each of these is reported once, on the `monoverse.json`: an exception that lets nothing through, a restriction that covers no checked file, and a broken `monoverse.json`.
  - `monoverse lint` inside a package checks that package. Elsewhere in a repository, it checks every workspace package with a `monoverse.json`.
  - `monoverse lint --staged` checks only the packages holding a staged file.
  - It prints `path:line:col  message` grouped by package, and exits 1 on any problem.
  - `@kestack/monoverse` exports `openProject` and `checkProject`: the same check, for a tool that knows a folder, its files, and each file's resolved imports.
  - It also exports `parseConfig`, `presets`, `isChecked`, `matches` and the folder helpers.
  - A checked package also reports `excepted`: each import a door or an exception lets through, and which one.
  - It reports `doors` too: every door folder that holds a checked file.
  - `@kestack/monoverse/oxlint` exports an oxlint JS plugin, `monoverse`, and `rules`, every oxlint rule this monorepo turns on, to spread into a lint config.
  - `@oxlint/plugins` is an optional peer.
  - `monoverse/no-comments` reports every comment except those tools read: `oxlint-disable…` with a reason after `--`, `@ts-expect-error`, `/// <reference>`, bundler hints, and a shebang.
  - `monoverse/no-star` reports `import * as` and `export *` of the package's own files.
  - `monoverse/values-before-types` keeps an index file's value exports before its type exports.
  - `rules` also turns on `typescript/ban-ts-comment`, `unicorn/no-abusive-eslint-disable` and `react/jsx-no-comment-textnodes`.

  **Patch**

  - Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
  - The `monoverse` command runs its source when the source sits beside it.
