---
'@kestack/auth-toolkit': patch
---

A device sign-in in a native app or a browser no longer fails to start: where the bundler gives an empty `node:os`, the device names itself by its system instead.
