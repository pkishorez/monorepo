---
'@kestack/connect-cloud': patch
'@kestack/connect-contracts': patch
'@kestack/connect-server': patch
'@kestack/connect-ui': patch
'@kestack/connect-sdk': patch
'@kestack/connect-app-todos': patch
---

An App's id and version can no longer name a folder outside it: every part refuses any id but lowercase letters, digits and dashes, and any version but numbers between dots. Versions sort with a missing number counted as 0. `Choose` carries the revision it was made from, and Cloud refuses one made from an older read. The Connect server waits in Asking until Cloud first answers, deleting nothing before.
