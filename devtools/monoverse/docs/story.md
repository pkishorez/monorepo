# The story of Monoverse

Monoverse has one job: hold the rules this monorepo's code follows, and tell
where the code breaks them. There are two kinds. Folder rules say which file
may import which, and live in each package's `monoverse.json`. File rules say
what may sit inside one file, such as no comments, and run in oxlint.

## The parts

```text
index.ts           the library DevTools and the command read
cli                the `monoverse lint` command
project            checks a whole project
  rules            reads a monoverse.json into its rules
    imports        judges one import
    contracts      judges what a contract folder exports
oxlint             the file rules, as an oxlint plugin
shared             what project and oxlint both read
  tree             paths, modules and packages, from a list of files
  comments         what a documentation comment may say, and where it may sit
```

## How they work together

`monoverse lint` lists the repository's files with git, and finds the
packages in the pnpm workspace. It hands the files to `project`, and prints
what comes back.

`project` reads each source file once, with oxc, and resolves its imports the
way TypeScript and Node do. For each package with a `monoverse.json`, `rules`
reads the file and fills in a preset. Then every import of a checked file goes
to `imports`, which says whether the import is to the file's own module, to a
module below it, or through a door; and every contract folder goes to
`contracts`. Last, `project` looks for modules that import each other in a
cycle. What it finds is a list of problems for each package, and the imports a
door or an exception let through, so DevTools can show where the rules bend.

The file rules run inside oxlint, one file at a time, so they cannot see the
package around a file. `no-comments` lets a documentation comment through on
anything exported. Only the command can tell whether someone outside the
package reaches that export, so `project` follows the package's `exports` and
reports a comment no one can read. Both halves judge a comment the same way,
through `shared/comments`.

`index.ts` is what DevTools imports: it opens a project and checks it through
the same functions the command uses, so both show the same problems.

## The doors

A part uses only the parts below it. One folder is used from beside, and it
is the preset's `shared/` door:

- **shared**: `project` and `oxlint` both need the tree of a package, and both
  judge documentation comments. It is pure, and imports nothing else of
  Monoverse.

There are no named doors and no exceptions. `index.ts` and `cli/` are the
top of the tree: they use the three parts below them.

## Where a change goes

| A change like this                            | goes here                   |
| --------------------------------------------- | --------------------------- |
| A new key in `monoverse.json`                 | `project/rules`, the schema |
| A new preset door folder                      | `project/rules`             |
| A new reason an import is refused             | `project/rules/imports`     |
| A contract may export one more kind of thing  | `project/rules/contracts`   |
| Imports through a new kind of path alias      | `project/source.ts`         |
| A new oxlint rule                             | `oxlint`                    |
| A documentation comment may say something new | `shared/comments`           |
| A new flag on `monoverse lint`                | `cli`                       |
