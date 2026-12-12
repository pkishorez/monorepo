---
'@kestack/monoverse': patch
---

Monoverse's code is one tree: `project` holds the rules it reads from a
`monoverse.json` (`project/rules`, with `imports` and `contracts` below it),
and `shared/` keeps only what `project` and `oxlint` both read, the tree and
the comment rules. How the parts fit together is in `docs/story.md`. Nothing an
app imports, no CLI output and no JSON Schema changed.
