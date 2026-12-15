---
'@kestack/desktop-shell': patch
---

New: the desktop shell of a kestack app, an Electron window on its live site, made from the app's one `shell.config.ts`.

- `kestack-desktop dev`, `build` and `package` run it or make the app a person installs, signed and notarized when asked.
- It runs the `desktop` half of every plugin the app depends on, and closes each one as the app quits.
- The window stays on the site's origin, and only that site is granted the permissions the config allows.
- Set the window's size, icon and category in the config.
- A `SKILL.md` guides an agent through it.
