---
'@kestack/devtools': patch
---

DevTools keeps what you reviewed, per file of each pull request, worktree or comparison, in a SQLite file beside its projects. Each mark holds the hash of the file's contents, so a file that changed since you marked it counts as unreviewed again, and the pull request list says how many files changed since your review.
