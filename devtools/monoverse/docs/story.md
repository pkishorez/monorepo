# The story of Monoverse

Monoverse has one job: hold the rules this monorepo's code follows, and tell
where the code breaks them. There are two kinds. Import rules say which file
may import which, and live in each package's `monoverse.json`. File rules say
what may sit inside one file, such as no comments, and run in oxlint.

## The parts

```text
index.ts        openRepo: what the command and a tool read
cli             the `monoverse lint` command
imports         who may import what
  config        reads a monoverse.json
  judge         judges one import, and finds cycles
files           what may sit inside one file
  oxlint        the file rules, as an oxlint plugin
  comments      what a documentation comment may say, and who can reach it
shared          what both halves read
  tree          paths, modules and packages, from a list of files
  source        each file's text and its imports, resolved
  workspace     which folders are pnpm workspace packages
```

## How they work together

`monoverse lint` lists the repository's files with git, or reads them as
staged. It hands them to `openRepo` and prints what comes back.

`openRepo` reads each source file once, with oxc, and resolves its imports
the way TypeScript and Node do. `imports` reads every package's
`monoverse.json` through `config`. Each import of a covered file goes to
`judge`, which says whether it is to the file's own module, to a module
below it, through a door or an exception, or refused. Then `judge` looks
for modules that import each other in a cycle. Last, `imports` checks each
import into another package against that package's guest lists.

The file rules run inside oxlint, one file at a time, so they cannot see the
package around a file. `no-comments` lets a documentation comment through on
anything exported. Only the command can tell whether someone outside the
package reaches that export, so `files/comments` follows the package's
`exports` and reports a comment no one can read. Both judge a comment the
same way.

## The doors

A part uses only the parts below it. Three folders are used from beside:

- **shared**: the imports check, the comment check and the command all read
  the same files, folders and workspace.
- **files/comments**: `no-comments` judges a comment the same way the
  command does.
- **imports/config**: the judge reads a door, a guest list and an exception
  in the shape the config gives them.

## Where a change goes

| A change like this                            | goes here                    |
| --------------------------------------------- | ---------------------------- |
| A new key in `monoverse.json`                 | `imports/config`, the schema |
| A new reason an import is refused             | `imports/judge`              |
| Imports through a new kind of path alias      | `shared/source`              |
| A new oxlint rule                             | `files/oxlint`               |
| A documentation comment may say something new | `files/comments`             |
| A new flag on `monoverse lint`                | `cli`                        |
