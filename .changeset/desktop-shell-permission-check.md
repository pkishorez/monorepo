---
'@kestack/desktop-shell': patch
---

The site's own origin is granted the permissions it checks, such as notifications and location. Electron passes that origin with a trailing slash, so comparing it as text refused every check.
