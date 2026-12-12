---
'@kestack/web-platform': patch
---

Drawers, pages and chats use the room their host says it needs (`--safe-top`, `--safe-right`, `--safe-bottom`, `--safe-left`) before the device's own, so an app shown inside another one is not pushed in twice.
