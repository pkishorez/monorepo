---
'@kestack/connect-plugin-code': patch
---

A new Session's or Fork's id is one plain path segment, and a start with an id already in use is refused before anything is made, so a failed start never removes another Session's worktree. A steer that fails no longer marks its turn failed.
