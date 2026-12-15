---
'@kestack/std-toolkit': patch
'@kestack/rpc-toolkit': patch
'@kestack/web-platform': patch
---

`OnOutdated` is now exported by `@kestack/std-toolkit/eschema`, beside `findOutdatedVersion`, and no longer by `@kestack/std-toolkit/replica`, which is gone. Change the import; nothing else is different. `rpc/version-gap` and `pwa/fake` read it from there, so update the three packages together.
