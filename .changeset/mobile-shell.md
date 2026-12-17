---
'@kestack/mobile-shell': patch
---

New: the iOS and Android shells of a kestack app, made from its one `shell.config.ts`.

- `kestack-mobile init` sets both projects up, `patch` adds the sign-in scheme, App-Bound Domains and permissions, and `sync` writes Capacitor's config and checks the projects against yours.
- The shells load the live site, or a folder of the app's own pages with `mobile.pages`, served at `kestack-page.invalid`.
- An iOS project may hold an extension, such as a widget.
- An iOS bundle id may end in a build setting, so one project makes a preview app beside the real one.
- A `SKILL.md` guides an agent through it.
- The shell tells the page how much the keyboard covers as it starts to move, and never resizes the web view, on iOS and Android alike, so the page makes the room and its header stays still. Add `@capacitor/keyboard` to the app's dependencies and run `kestack-mobile patch`, which sets Android's main activity to `adjustNothing`.
