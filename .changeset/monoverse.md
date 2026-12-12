---
'@kestack/monoverse': patch
---

A new package, released for the first time. It holds the rules this monorepo's code follows. The folder rules named in a package's `monoverse.json` are checked by the `monoverse lint` CLI and by DevTools' Monoverse, using one engine. The oxlint rules every file follows ship beside them.

**Minor**

- `monoverse.json` sits beside a package's `package.json`. A package without one is not checked.
- In `monoverse.json`, each key of `areas` is a folder with its own rules, and `ignore` lists the files skipped.
- Give each area either a `preset` (`"default"` or `"kabuki"`) or its own `rules`. An area takes nothing from one around it.
- A file belongs to the area with the longest folder that holds it. A file in no area is not checked.
- An area's `exceptions` and `restrictions` each take a `from` glob, a `to` glob and a `reason`.
- An area's `doors` each take a `path`, a module folder or a source file, and a `reason`. Everything below the folder holding it may import it, such as a Connect Plugin's `src/plugin.ts`.
- Whether a module is a door is decided by the area that holds it.
- The `default` preset opens `shared/` and `contract/` folders.
- The `kabuki` preset refuses `react` in `logic/`.
- Modules of a package that import each other in a cycle, through doors or exceptions, are a problem, shown with the cycle's path. No exception lifts it.
- A child that imports the parent using it, through a door or an exception, is such a cycle too.
- An area that names more than three doors and exceptions gets a warning, which is printed and fails nothing.
- Its JSON Schema ships as `@kestack/monoverse/schema.json`.
- The imports rule: a file may import any file in its own module, and the index file of any module below it. Beside or above it, it may import only a door's index file.
- Imports are followed as TypeScript and Node follow them: relative paths, tsconfig `paths`, package.json `imports` and a package naming itself.
- An import into another package is not judged.
- The contracts rule: the required contract folders must exist.
- A contract exports only `Context.Service`, error classes (Effect's, or ones that extend the built-in `Error`) and constants that are a plain fixed string as values, and everything else as types.
- The `kabuki` preset treats `stories/` as a tree beside the Actor tree.
- A `stories/` folder may import the index file of the Actor that holds it, and the `stories/index.ts` of any Actor below that one. It may not import any other file beside or above it unless a door opens it.
- `rules.imports.trees` names such folders in an area's own rules.
- The `kabuki` preset's doors include `server/db`, a server's one table and its entities.
- They also include `mcp/*/contract`, an MCP Toolkit's tools, for that server only.
- `exceptions` let through an import the imports rule refuses.
- `restrictions` refuse more imports, by path or by package name. `"react"` covers `react/jsx-runtime`. No exception lifts a restriction.
- Each of these is reported once, on the `monoverse.json`: a door no import needs, an exception that lets nothing through, a restriction that covers no checked file, and a broken `monoverse.json`.
- `monoverse lint` inside a package checks that package. Elsewhere in a repository, it checks every workspace package with a `monoverse.json`.
- `monoverse lint --staged` checks only the packages holding a staged file.
- It prints `path:line:col  message` grouped by package, and exits 1 on any problem.
- `@kestack/monoverse` exports `openProject` and `checkProject`: the same check, for a tool that knows a folder, its files, and each file's resolved imports.
- It also exports `parseConfig`, `presets`, `areaOf`, `isChecked`, `matches` and the folder helpers.
- A checked package also reports `excepted`: each import a door or an exception lets through, and which one.
- It reports `doors` too, every door folder that holds a checked file and every named door, and its `warnings`.
- `@kestack/monoverse/oxlint` exports an oxlint JS plugin, `monoverse`, and `rules`, every oxlint rule this monorepo turns on, to spread into a lint config.
- `@oxlint/plugins` is an optional peer.
- `monoverse/no-comments` reports every comment except those tools read: `oxlint-disable…` with a reason after `--`, `@ts-expect-error`, `// @internal`, `/// <reference>`, bundler hints, and a shebang.
- In a package without `"private": true`, `monoverse/no-comments` also allows a documentation comment on an exported declaration or its member. It starts with one sentence, has 10 lines at most, and uses no tag but `@example` and `@deprecated`.
- `monoverse lint` reports a documentation comment on something the package's `exports` do not lead to, in every published package of the workspace.
- `monoverse.workspace.json`, at the repository's root, lists in `commentsNotCleanedYet` the packages exempt from `monoverse/no-comments`, and in `ignore` the files no rule reads. `monoverse lint` fails when a listed package no longer needs its place. Its JSON Schema ships as `@kestack/monoverse/workspace.schema.json`.
- `monoverse/no-comment-text` reports `// text` written as the text of a JSX element, where it is drawn on the screen.
- `monoverse/no-star` reports `import * as` and `export *` of the package's own files.
- `monoverse/values-before-types` keeps an index file's value exports before its type exports.
- `rules` also turns on `typescript/ban-ts-comment`, `typescript/consistent-type-imports`, `unicorn/no-abusive-eslint-disable`, `eqeqeq` (with `== null` allowed) and `import/no-cycle`.
- `plugins` names the oxlint plugins `rules` needs: oxlint's defaults, and `import`.

**Patch**

- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
- The `monoverse` command runs its source when the source sits beside it.
