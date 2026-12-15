---
'@kestack/monoverse': patch
---

First release. `@kestack/monoverse` checks that a package's folders follow the rules it names in its `monoverse.json`, and ships the oxlint rules this monorepo's code follows.

**Minor**

- `monoverse lint` checks a package, or every package of a workspace that has a `monoverse.json`. `--staged` checks only the packages with a staged file.
- A module imports only its children. Beside or above it, it imports only a door, or an `exceptions` entry with its reason. `restrictions` refuse more.
- Each area of a package has its own rules, or a preset: `default`, or `kabuki` for a Kabuki app.
- Modules that import each other in a cycle are a problem. So is a door or an exception nothing needs.
- `/oxlint` is an oxlint plugin with `no-comments`, `no-comment-text`, `no-star` and `values-before-types`, and `rules`, every oxlint rule to spread into a config.
- The JSON Schemas of `monoverse.json` and `monoverse.workspace.json` ship with the package. Point `$schema` at `https://unpkg.com/@kestack/monoverse/schema.json` or `https://unpkg.com/@kestack/monoverse/workspace.schema.json`; nothing has to be installed for an editor to read them.
- `openProject` and `checkProject` run the same check from code, as DevTools does.
