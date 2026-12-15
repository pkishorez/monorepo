# @kestack/monoverse

The rules this monorepo's code follows: the folder rules a package's monoverse.json names, checked by the monoverse lint CLI and by DevTools' Monoverse, and the oxlint rules every file follows

## Big picture

A package is one job, split into a tree of smaller ones. Each folder with an
index file is a **module**: one part, private behind that file. A module
imports only its children. A sibling or a parent is imported only through a
**door**, or by a single **exception** with its reason. Few doors and
exceptions mean the folders follow the parts, and the package stays easy to
change.

```text
src/main.ts ──► src/app ──► src/app/view       a child: always open
                  │
                  └───────► src/shared         beside it: only a door
```

A package says what its rules are in one `monoverse.json` beside its
`package.json`, by **area**: a folder, with a preset or its own rules, and
its own doors, exceptions and restrictions. `monoverse lint` checks it from
the command line, in a commit hook and in CI, and the Monoverse Tool in
[@kestack/devtools](../devtools/README.md) marks the same problems on the
package's folder tree, through the same functions. A package without a
`monoverse.json` has no folder rules.

A file may import any file in its own module; below it, the index file of
any module, at any depth; beside or above it, only a door. Doors, opened by
a preset's folder names such as `shared/` or named one by one, are open to
everything below the folder that holds them. Modules that import each other
in a cycle are a problem, whatever lets the imports through, and so is a
child that imports the parent using it. Beside its
violations, a check tells each import a door or an exception lets through,
so a view can show where the parent-to-child rule bends.

Every import is followed the way TypeScript and Node follow it: relative
paths, `.js` written for `.ts`, folder index files, tsconfig `paths`
(through `extends` and `references`), package.json `imports` (`#name`), and
a package naming itself. A tsconfig that cannot be read, such as one that
extends a package not installed, is passed over. Any import that lands on a file of the same
package is judged, in an `import`, an `export … from` or an `import()` of
a string literal, type-only ones included. A file in another package,
nested ones included, or in `node_modules`, is not.

The `kabuki` preset fills the rules in for a Kabuki app, following the
[kabuki-guidelines](../../.claude/skills/kabuki-guidelines/SKILL.md) skill.

It also holds the oxlint rules the code inside each file follows, such as
`no-comments`, `no-star` and `values-before-types`, so every rule this
monorepo adopts lives in one package. `monoverse lint` finishes one of them: it
follows a published package's `exports` to tell whether anyone can reach the
thing a documentation comment is on. DevTools does not show that check. Why each rule is on, and which were
weighed and left off, is in
[docs/lint-rules.md](docs/lint-rules.md).

How the parts of this package fit together is in
[docs/story.md](docs/story.md).

## Install

```sh
pnpm add -D @kestack/monoverse
```

- `@oxlint/plugins` (optional): the types of `@kestack/monoverse/oxlint`, for a config written in TypeScript.

## Exports

### `@kestack/monoverse`

| Export             | What it does                                                                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `openProject`      | Opens a folder and its list of files: checks packages and lists each file's imports, parsing a file once.                                                 |
| `checkProject`     | Checks every package with a `monoverse.json`, or the ones named, and reports each package's problems and the imports a door or an exception lets through. |
| `configFile`       | The file name, `monoverse.json`.                                                                                                                          |
| `parseConfig`      | Reads a `monoverse.json`'s text into its settings, with the preset expanded, or says what is wrong.                                                       |
| `areaOf`           | The area a file of the package belongs to, the one with the longest folder that holds it, or none.                                                        |
| `presets`          | The ready-made rules, `default` and `kabuki`.                                                                                                             |
| `isChecked`        | Whether a package checks a file: inside an area, not a declaration or minified file, and not ignored.                                                     |
| `matches`          | Whether a glob matches a path, a folder or package name covering everything inside it.                                                                    |
| `sourceExtensions` | The extensions of the files the rules read.                                                                                                               |
| `isSource`         | Whether a file has one of those extensions.                                                                                                               |
| `listTree`         | Reads modules and packages from a list of files.                                                                                                          |
| `indexFiles`       | The file names that make a folder a module.                                                                                                               |
| `isIndexFile`      | Whether a file is a module's index file.                                                                                                                  |
| `isInside`         | Whether a path sits strictly inside a folder.                                                                                                             |
| `parentOf`         | The folder holding a path.                                                                                                                                |
| `joinPath`         | A name inside a folder.                                                                                                                                   |
| `relativeTo`       | A path as seen from a folder that holds it.                                                                                                               |

### `@kestack/monoverse/oxlint`

| Export    | What it does                                                                                                            |
| --------- | ----------------------------------------------------------------------------------------------------------------------- |
| `default` | The oxlint JS plugin `monoverse`, with its rules `no-comments`, `no-star`, `no-comment-text` and `values-before-types`. |
| `rules`   | Every oxlint rule this monorepo turns on, plugin and built-in, to spread in.                                            |
| `plugins` | The oxlint plugins `rules` needs: oxlint's defaults, and `import`.                                                      |

### `@kestack/monoverse/schema.json`

The JSON Schema of `monoverse.json`. Set `$schema` to
`https://unpkg.com/@kestack/monoverse/schema.json`, so an editor reads it
without the package installed.

### `@kestack/monoverse/workspace.schema.json`

The JSON Schema of `monoverse.workspace.json`. Set `$schema` to
`https://unpkg.com/@kestack/monoverse/workspace.schema.json`.

## Usage

### Lint a repository

Give a package a `monoverse.json`, then run `monoverse lint`. Inside a
package it checks that package; anywhere else in the repository, every
workspace package with a `monoverse.json`. `--staged` checks only the
packages that hold a staged file, each one whole, for a commit hook. A
published package's documentation comments are checked with or without a
`monoverse.json`.

```json
{
  "$schema": "https://unpkg.com/@kestack/monoverse/schema.json",
  "ignore": ["**/tests/**", "**/*.test.ts"],
  "areas": {
    "src": {
      "preset": "default",
      "doors": [
        { "path": "src/core/actor", "reason": "Every part is built on Actors." }
      ]
    },
    "src/app": { "preset": "kabuki" }
  }
}
```

```text
$ monoverse lint
packages/invalid
  packages/invalid/monoverse.json:1:1  monoverse.json "areas.src" needs exactly one of "preset" and "rules".

packages/web
  packages/web/src/start.ts:1:22  './feature/part.ts' reaches inside src/feature. Import src/feature through its index file, and export what you need from there.

monoverse: 2 problems in 2 of 3 packages.
```

- Each key of `areas` is a folder, relative to the package; `"."` is the
  whole package. A file belongs to the area with the longest folder that
  holds it, and takes nothing from an area around it. A file in no area is
  not checked. `ignore` are globs of files skipped, in every area.
- Every path and glob is relative to the package, in an area too.
- An area has exactly one of `preset` and `rules`, and may have `doors`,
  `exceptions` and `restrictions`. Any other key is an error, and a broken
  `monoverse.json` is told once, on itself.
- `default` has two door folders, `shared/` and `contract/`. A `contract/`
  exports only these as values: a `Context.Service`, an error class (Effect's,
  or one that extends the built-in `Error`), and a constant that is a plain
  fixed string, such as `export const PLUGIN_NAME = 'Haptics'`. Everything
  else, a function or an object included, it may export only as a type.
- `kabuki` has the door folders `logic/shared`, `view/shared`,
  `children/shared`, `capabilities/*/contract`, `services/*/contract`,
  `replica`, `server/rpc/contract`, `server/rpc/*/contract`, `server/db`,
  `http/*/contract` and `mcp/*/contract`. It requires each
  `services/<name>/` to have its `contract/`, holds it and
  `capabilities/*/contract/` to the same rule as above, and refuses `react`
  in any `logic/`.
- `replica/`, at an app's or a feature's root, holds the Groups, Collections,
  Singles and shared queries and mutations of `@kestack/replica-toolkit`,
  open to every Actor below that root. It may import `services/*/contract`
  and an outer `replica/`. `kabuki` refuses it `react` and a storage door
  (`@kestack/replica-toolkit/opfs`, `/idb`, `/memory`), and refuses any
  import of a `replica/` inside an `actor-*/`.
- `kabuki` also has the tree `stories`, which follows the Actor tree: a
  `stories/` folder may import the index file of the folder that holds
  it, `actor-x/stories/` its Actor's `actor-x/index.ts`, and the
  `stories/index.ts` of any Actor below that one, at any depth. Nothing
  else beside or above it that a door does not open. In an area's own
  `rules`, `imports.trees` names such folders.
- Whether a module is a door is for the area that holds it to say: above,
  code in `src/app` may import `src/shared/`, a door of `src`, and nothing
  else beside `src/app`. A contract is judged by its own area, and an
  import by the exceptions and restrictions of the area it is in.
- Paths are printed from where it runs, so a terminal can open them. It
  exits 1 on any problem. A warning is printed too, and fails nothing.
- With `--staged`, the files and their text are the index's, what the
  commit will hold, so a file staged in part is judged as staged. Imports
  are still resolved on the disk, so a target must also be there.
- At the root, the workspace packages are the `packages` of
  `pnpm-workspace.yaml`, else the `workspaces` of `package.json`; when
  neither names any, every package is.

### Open a door, let an import through, or refuse one

Prefer none of these: move code below what uses it, or into `shared/`. When
the tree cannot hold as it is, say so once, with the reason.

```json
{
  "areas": {
    "src": {
      "preset": "kabuki",
      "doors": [
        {
          "path": "src/plugin.ts",
          "reason": "The ui/ calls the Plugin this defines and the server/ serves it."
        }
      ],
      "exceptions": [
        {
          "from": "src/cli/serve/",
          "to": "src/app/*/server/index.ts",
          "reason": "The CLI hosts every Tool's server: it is the one place that puts them together."
        }
      ],
      "restrictions": [
        {
          "from": "src/services/**",
          "to": "react",
          "reason": "A service runs outside React; only a View draws."
        }
      ]
    }
  }
}
```

- A door's `path` is a module folder, which opens its index file, or a
  source file. Either is open to every file below the folder that holds it:
  `src/core/actor` to all of `src/core/`.
- An exception lifts what the imports rule refuses, from one place to
  another. A restriction refuses more, and no exception lifts it. Their
  `from` and `to` are globs, and a folder covers everything inside it.
- A restriction's `to` is a path in the package when the import lands on
  one, and otherwise the import as written: `"react"` covers `react` and
  `react/jsx-runtime`, and `"@effect/*"` every `@effect` package.
- A door's `path` and an entry's `from` must be in the area that lists them.
- A door no import needs, an exception that lets nothing through, and a
  restriction whose `from` covers no checked file are problems too, told
  once on the `monoverse.json`, so none outlives the code it was written
  for. A preset's own restriction is never one.
- More than three doors and exceptions named in one area is a warning, told
  on that area. A large package split into areas is several small stories,
  each held to the limit. The folders a preset opens do not count.

### Break a cycle

Doors and exceptions let modules import each other, and nothing lets them do
so in a circle:

```text
src/a/one.ts:1:19  '../b/index.ts' closes a cycle: src/a → src/b → src/a. Move what they share below one of them, or into a door that imports neither.
```

- A child knows nothing about its parent. One that imports the parent using
  it is a cycle, even when the parent is a door, such as
  `logic/shared/selectors/` importing `logic/shared/index.ts`. Give what the
  child needs its own module beside it, such as `logic/shared/shape/`.
- The path names modules. A source file opened as a door, such as
  `src/plugin.ts`, is named by itself, since the rest of its module was not
  imported.
- The imports `stories/` makes as a tree are not counted, nor are imports
  the rules already refuse.

### Check from a tool

A tool that knows a folder and its files, as DevTools does, opens it once,
then checks its packages and draws its imports from the same parse.

```ts
import { openProject } from '@kestack/monoverse';

// files: relative to root, as git lists them (tracked, and new ones not ignored)
const project = openProject({ root: '/repo', files });

for (const { path, result } of project.check()) {
  if (result._tag === 'Invalid') console.log(result.file, result.message);
  if (result._tag === 'Checked')
    for (const v of result.violations)
      console.log(`${v.file}:${v.line}:${v.column} ${v.kind} ${v.message}`);
}

project.importsOf('alias/src/start.ts');
// [{ specifier: '@/feature/index.ts', target: 'alias/src/feature/index.ts', line: 1, column: 22 }, …]
```

- `check({ packages })` checks only the packages named; one without a
  `monoverse.json` comes back `Unchecked`.
- A Violation's `kind` is `inside`, `door`, `contract`, `restriction`,
  `cycle`, `unused-door`, `unused-exception` or `stale-restriction`; `to`
  is the file imported, when there is one.
- A `Checked` result gives `warnings` beside its `violations`, each of kind
  `loose`: too many doors and exceptions named in one area.
- A `Checked` result also gives `excepted`, each import a door or an
  exception lets through, with `by` saying which, and `doors`, every door
  folder that holds a checked file and every named door, so a view can mark the doors nothing
  uses.
- Imports are resolved on the disk under `root`, and only a file in
  `files` is a target. `read` may hand over each file's text instead of
  the disk.

### Turn on the oxlint rules

Load the plugin in a Vite+ `lint` config and spread in `rules`, with the
`plugins` they need. A package not cleaned up yet goes on the `exempt` list of
`no-comments`, by its `package.json` name.

```ts
import { defineConfig } from 'vite-plus';
import { plugins, rules } from './devtools/monoverse/src/oxlint/index.ts';
import workspace from './monoverse.workspace.json' with { type: 'json' };

export default defineConfig({
  lint: {
    plugins: [...plugins],
    jsPlugins: [
      {
        name: 'monoverse',
        specifier: './devtools/monoverse/src/oxlint/index.ts',
      },
    ],
    options: { reportUnusedDisableDirectives: 'error' },
    rules: {
      ...rules,
      'monoverse/no-comments': [
        'error',
        { exempt: workspace.commentsNotCleanedYet },
      ],
    },
    ignorePatterns: workspace.ignore,
  },
});
```

```json
{
  "$schema": "https://unpkg.com/@kestack/monoverse/workspace.schema.json",
  "commentsNotCleanedYet": ["docs"],
  "ignore": ["**/*.gen.ts"]
}
```

- `monoverse lint` reads the same `monoverse.workspace.json`, at the
  repository's root. It fails when a listed package holds no refused comment
  any more, so the list only shrinks, and says how many comments are left.
- Outside this repository, the specifier is `@kestack/monoverse/oxlint`, and
  `rules` and `plugins` come from the same import.
- `no-comments` lets through what a tool reads: `oxlint-disable…` with the
  rules named and a reason after `--`, `@ts-expect-error`, `// @internal`,
  `/// <reference>`, bundler hints, `/* glsl */` just before a template
  literal, and a shebang. It has no autofix, and cannot itself be turned
  off.
- In a package without `"private": true`, it also lets through a `/** */` on an
  exported declaration or its member, or on a member of a type one names,
  such as a parameter's options type: one sentence first, 10 lines at most,
  and no tag but `@example` and `@deprecated`. `monoverse lint` then refuses
  one on something the package's `exports` do not lead to.
- The plugin must be named `monoverse`, the prefix `rules` uses.
