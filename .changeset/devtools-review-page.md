---
'@kestack/devtools': patch
---

A pull request, a worktree's uncommitted changes, or two branches compared open one review page: the changed files as a tree of folders, where a chain of single folders is one row, beside the unchanged files dimmed or hidden. Each file has a Reviewed check and a Diff button; a folder's check marks every changed file in it, and says "3 of 7" or done. The diff opens beside the tree, or as its own screen on a phone with Previous and "Reviewed, next". A file changed since you reviewed it says so and counts as unreviewed again, and the page says how many you reviewed and how many changed since. Nothing is checked out: a pull request's diff comes from git's history. Every mark of a review is read, however many files it has.
