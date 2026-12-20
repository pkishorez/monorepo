---
'@kestack/devtools': patch
---

A folder on the review page has a Diff button: it shows every changed file under the folder, each under a sticky header with its own Reviewed check. Files already reviewed start closed, and in a folder of more than 30 changed files every file starts closed. The server reads a diff of a folder as one patch per file.
