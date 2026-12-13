---
'@kestack/kabuki': patch
'@kestack/connect-protocol': patch
---

A parent whose Child is always there now emits its declaration types: the Slot of an always Child stays an intersection, so TypeScript names it instead of spelling out Kabuki's private `made` symbol. Connect's protocol now builds the types of its `agent` module.
