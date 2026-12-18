# Monoverse is doors and guest lists, in one file per package

Monoverse grew to eleven ideas: areas, two presets, door folders, named
doors, exceptions, restrictions, trees, contract value rules, `ignore`, a
workspace file and the comment rules. Nobody could say in a sentence what it
checks. It also stopped at a package's edge, so it could not say that only
the Launcher may import Cloud's contract for the Launcher.

It now checks one thing, who may import what, the same way inside a package
and between packages:

> Inside what a package covers, a parent imports only its children, unless
> its `monoverse.json` says otherwise, and why. Across packages, an export
> may say who it is for.

## The file

One `monoverse.json` beside a package's `package.json`. A package with one is
checked; a package without one is not. Nothing is built in: no presets, no
folders skipped by name, no workspace file.

```jsonc
{
  "covers": ["src"],
  "exports": {
    "./cloud/launcher": [
      "@kestack/connect-v2-cloud",
      "@kestack/connect-v2-launcher",
    ],
  },
  "folders": {
    "src/**/shared": "*",
    "src/plugin": {
      "for": ["src/app", "src/cli"],
      "why": "The ui calls the Plugin this defines and the CLI serves it.",
    },
  },
  "exceptions": [
    {
      "from": "**/*.test.ts",
      "to": "*",
      "why": "A test reaches into what it tests.",
    },
    {
      "from": "src/routeTree.gen.ts",
      "to": "*",
      "why": "Generated: it imports every route.",
    },
  ],
}
```

- **`covers`**: globs of the folders checked. Left out, the whole package.
  A file outside is not checked, and checked code may import it freely, so a
  package adopts Monoverse one folder at a time.
- **`exports`**: a guest list for each subpath of `package.json` `exports`.
  An entry names a package, or one folder of it (`@kestack/x/src/ui`); globs
  are allowed. An export left out is open to anyone who depends on the
  package. The provider owns the rule, so it holds for every importer, with
  or without its own `monoverse.json`, inside its `covers` or not.
- **`folders`**: doors inside the package. A key is a glob of folders with
  an index file, or of single source files. A door opens its own index file
  and the index files of the folders directly inside it, so those folders
  also import each other. `"*"` opens it to its siblings and everything
  inside them, never to its own children. A list opens it to those folders
  only: a path from the package, or one starting with `.` from the door,
  such as `"../.."`.
- **`exceptions`**: an import the rules refuse, let through. `from` and `to`
  are globs; `"to": "*"` lets a file import anything, `"from": "*"` lets
  anyone import a file. An import an exception names is also left out of
  the cycle check, so a test helper beside the code it tests closes no
  cycle. An exception is not a fault: it is how the package is built, said
  where anyone can read it.

A value in `exports` and `folders` takes three forms: `"*"`, a list, or
`{ "for": …, "why": "…" }`. `why` is required on an exception and optional
elsewhere.

Always, with no config: files in one module import each other; a parent
imports the index file of any module below it, at any depth; a child never
imports its parent; no cycles. Only source files are judged: CSS, JSON and
assets are not. A door, a guest entry or an exception that lets nothing
through, or names a folder that does not exist, is an error.

`monoverse lint --staged` reads what is staged, and checks the whole
repository with it.

Every import into a covered file that one of these lets through comes back
with the rule that let it: child, door, guest list or exception, with its
`why`. A view needs nothing more from the check.

## What goes where

| Before                                                        | Now                                                                                                                         |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `default` preset                                              | `"**/shared": "*"` and `"**/contract": "*"`, written where a package uses them                                              |
| `kabuki` preset                                               | Its door folders, written out in each Kabuki app's file. The Actor names stay a convention of the `kabuki-guidelines` skill |
| `stories/` as a tree                                          | An exception, where a Story needs one                                                                                       |
| `areas`                                                       | `covers`, and doors written by their full path                                                                              |
| `ignore` in a package                                         | An exception from those files to `"*"`                                                                                      |
| `monoverse.workspace.json`                                    | Gone. oxlint's `ignorePatterns` skip generated files and fixtures, and the comment check skips `*.gen.*` files              |
| Restrictions between folders                                  | A door's guest list, said the positive way, or nothing where the base rule already refuses the import                       |
| Restrictions on a package, such as `react`                    | oxlint `no-restricted-imports` in `vite.config.ts`                                                                          |
| A `contract/` exports only services, errors and plain strings | The oxlint rule `monoverse/contract-values`, turned on in `vite.config.ts` for the same folders as before                   |
| `commentsNotCleanedYet`                                       | Gone: the list was empty                                                                                                    |
| `connectParts` in `vite.config.ts`                            | Guest lists on Connect's contracts package                                                                                  |

## Considered Options

- **A `contracts` preset that reads `<provider>/<consumer>` from folder
  names**: rejected. It is magic a reader has to learn, and a guest list
  says the same in plain words.
- **Each importer lists what it may use**: rejected. `package.json`
  `dependencies` already says that per package; the provider deciding who
  uses its API is the rule worth writing.
- **Doors only to siblings, a second kind to their children**: rejected. A
  sibling can pass a door on to its children through its own index file, so
  the difference holds nothing.
- **Exceptions as warnings**: rejected. They are part of the design; a
  warning on every run teaches people to skip warnings.

## Consequences

- Every `monoverse.json` changes at once, with the check, in one commit.
  Their doors and exceptions keep their reasons as `why`. The old
  `apps/connect/` files stay as they are: that folder holds no packages,
  and nothing checks it.
- The package restrictions of foundation/kabuki and the Kabuki apps move to
  `vite.config.ts`, which grows.
- DevTools' Monoverse view is gone. A new portal is designed after the
  check settles.
- Then Connect's contracts move into one package whose guest lists say
  who consumes each one, and the release tool in rpc-toolkit reads the same
  lists.
