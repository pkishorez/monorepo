---
'@kestack/kabuki': patch
'@kestack/devtools-kabuki': patch
---

A parent's Update no longer works out its Children again when a slot hands no Props and its keys are the same array as before: renaming a board of 10,000 rows drops from 2.7ms to 0.18ms. `runtime.restores` counts how many times a Runtime was restored, so DevTools' Recorder no longer reads the whole Snapshot after every Message.
