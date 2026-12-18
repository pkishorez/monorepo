# @kestack/monoverse

The rules this monorepo's code follows: who may import what, as each package's monoverse.json says and the monoverse lint CLI checks, and the oxlint rules every file follows

## Big picture

A package is one job, split into a tree of smaller ones. Each folder with an
index file is a **module**: one part, private behind that file. A parent
imports its children. A sibling or a parent is imported only through a
**door**, or by an **exception** with its `why`. Between packages, an export
may keep a **guest list** of the packages that may import it.

```text
src/main.ts ──► src/app ──► src/app/view       a child: always open
                  │
                  └───────► src/shared         beside it: only a door
```

A package with a `monoverse.json` beside its `package.json` is checked; one
without is not. Nothing is built in: no presets, and no folder skipped by
its name. Tests and generated files are exceptions, written where anyone can
read them. Why it is shaped this way is in
[ADR 0025](../../docs/adr/0025-monoverse-is-doors-and-guest-lists.md).

These hold with no config:

- Files in one module import each other.
- A parent imports the index file of any module below it, at any depth.
- A child never imports its parent.
- No cycles.

Every import is followed the way TypeScript and Node follow it: relative
paths, `.js` written for `.ts`, folder index files, tsconfig `paths`,
package.json `imports` and a package naming itself. Only source files are
judged: CSS, JSON and assets are not. An import into another package is
judged by its package name and subpath, against that package's `exports`.

The package also holds the oxlint rules the code inside each file follows,
such as `no-comments` and `contract-values`. `monoverse lint` finishes one
of them: it follows a published package's `exports` to tell whether anyone
can reach what a documentation comment is on. Why each rule is on is in
[docs/lint-rules.md](docs/lint-rules.md). How the parts of this package fit
together is in [docs/story.md](docs/story.md).

## Install

```sh
pnpm add -D @kestack/monoverse
```

- `@oxlint/plugins` (optional): the types of `@kestack/monoverse/oxlint`, for a config written in TypeScript.

## Exports

### `@kestack/monoverse`

| Export       | What it does                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| `openRepo`   | Opens a folder and its list of files, and checks its imports and comments, parsing each file once.    |
| `configFile` | The file name, `monoverse.json`.                                                                      |
| `isSource`   | Whether a file is one the rules read: `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs` or `.cjs`. |

### `@kestack/monoverse/oxlint`

| Export    | What it does                                                                                                                                  |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `default` | The oxlint JS plugin `monoverse`, with its rules `no-comments`, `no-comment-text`, `no-star`, `values-before-types` and `contract-values`.    |
| `rules`   | Every oxlint rule this monorepo turns on everywhere, plugin and built-in, to spread in. `contract-values` is not in it: turn it on by folder. |
| `plugins` | The oxlint plugins `rules` needs: oxlint's defaults, and `import`.                                                                            |

### `@kestack/monoverse/schema.json`

The JSON Schema of `monoverse.json`. Set `$schema` to
`https://unpkg.com/@kestack/monoverse/schema.json`, so an editor reads it
without the package installed.

## Usage

### Lint a repository

Give a package a `monoverse.json`, then run `monoverse lint`. Inside a
package it checks that package; anywhere else in the repository, every
workspace package. `--staged` reads the files as they are staged, and still
checks the whole repository, for a commit hook.

```json
{
  "$schema": "https://unpkg.com/@kestack/monoverse/schema.json",
  "covers": ["src"],
  "folders": {
    "src/**/shared": "*",
    "src/plugin": {
      "for": ["src/app", "src/cli"],
      "why": "The app calls the Plugin this defines, and the CLI serves it."
    }
  },
  "exceptions": [
    {
      "from": "**/tests/**",
      "to": "*",
      "why": "A test reaches into what it tests."
    }
  ]
}
```

```text
$ monoverse lint
packages/app
  packages/app/src/app/view.ts:3:20  '../cli/index.ts' is beside or above this file, and no door lets it through. Move it below what uses it, or open a door for it in monoverse.json.

monoverse: 1 problem in 1 package.
```

- It exits 1 when there is a problem, and 2 on a wrong flag.
- A published package's documentation comments are checked with or without
  a `monoverse.json`. A file named `*.gen.*` is generated, and its comments
  are not judged.

### Write a monoverse.json

It has four keys, all optional.

- **`covers`**: globs of the folders checked. Left out, the whole package.
  A file outside is not checked, and checked code imports it freely.
- **`folders`**: doors. A key is a glob of folders with an index file, or of
  single source files. A door opens its own index file and those of the
  folders directly inside it, which also import each other.
- **`exports`**: a guest list for each subpath of `package.json` `exports`.
  An entry names a package, or a folder of one (`@kestack/hub/src/ui`), and
  globs are allowed. An export left out is open to anyone. The rule holds
  for every importer, with or without its own `monoverse.json`.
- **`exceptions`**: `{ "from", "to", "why" }`, an import the rules refuse,
  let through. `"to": "*"` lets a file import anything, and `"from": "*"`
  lets anyone import a file. An import an exception names is left out of the
  cycle check too.

A door or an export takes one of three values:

| Value                      | Open to                                                                                                              |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `"*"`                      | A door: its siblings and everything inside them, never its own children. An export: anyone.                          |
| a list                     | A door: those folders, from the package, or from the door when the entry starts with `.`. An export: those packages. |
| `{ "for": …, "why": "…" }` | The same, with the reason a reader sees in the problem.                                                              |

A door, a guest name or an exception that lets nothing through, or that
matches nothing, is a problem, so the file never holds a rule nobody needs.

### Break a cycle

```text
src/a/index.ts:1:8  '../b/index.ts' closes a cycle: src/a → src/b → src/a. Move what they share below one of them, or into a door that imports neither.
```

Move what both use into a folder neither imports through the other, or join
the two modules into one.

### Check from a tool

```ts
import { openRepo } from '@kestack/monoverse';

const repo = openRepo({ root, files });
for (const { path, problems, imports } of repo.imports())
  console.log(path, problems.length, imports.length);
```

- `imports()` gives a report for each checked package: its `problems`, and
  `imports`, every import it let through with `by` saying how (`same`,
  `child`, `door`, `exception`, `outside` or `guest`) and its `why`.
- `comments(packages)` gives each package's documentation comments no one
  can reach.
- `files` are paths from `root`. `read` may hand over each file's text
  instead of the disk.

### Turn on the oxlint rules

Load the plugin in a Vite+ `lint` config and spread in `rules`, with the
`plugins` they need.

```ts
import { defineConfig } from 'vite-plus';
import { plugins, rules } from '@kestack/monoverse/oxlint';

export default defineConfig({
  lint: {
    plugins: [...plugins],
    jsPlugins: [{ name: 'monoverse', specifier: '@kestack/monoverse/oxlint' }],
    options: { reportUnusedDisableDirectives: 'error' },
    rules,
    overrides: [
      {
        files: ['**/src/**/contract/**'],
        rules: { 'monoverse/contract-values': 'error' },
      },
    ],
  },
});
```

- `no-comments` lets through what a tool reads: `oxlint-disable…` with the
  rules named and a reason after `--`, `@ts-expect-error`, `// @internal`,
  `/// <reference>`, bundler hints, `/* glsl */` just before a template
  literal, and a shebang. It has no autofix, and cannot itself be turned
  off.
- In a package without `"private": true`, it also lets through a `/** */` on
  an exported declaration or its member, or on a member of a type one names:
  one sentence first, 10 lines at most, and no tag but `@example` and
  `@deprecated`. `monoverse lint` then refuses one on something the
  package's `exports` do not lead to.
- `contract-values` lets a `contract/` folder export as values only a
  `Context.Service`, an error class and a `const` holding a plain fixed
  string, and re-export only from inside itself.
- The plugin must be named `monoverse`, the prefix `rules` uses.
