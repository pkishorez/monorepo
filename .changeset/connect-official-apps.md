---
'@kestack/connect': patch
'@kestack/connect-plugin': patch
---

Connect's own apps now come from the release list each Cloud serves, and are added to one Computer at a time.

- `ke-connect` downloads an official app from the place its Cloud names in the Heartbeat answer, checks every file against the release's hash, and switches to a new release when Cloud lists one. It no longer asks GitHub for tags.
- `ke-connect add <folder>` adds an app of your own to this Computer only. Its folder's name, and the name in its `plugin.ts`, must start with `local-`.
- `ke-connect release -m "<what changed>"` writes what a Plugin builds to into its `releases.json`; `--check` fails when the Plugin changed since. `ke-connect releases` builds every Plugin of a folder into archives and the release list a deploy serves.
- `ke-connect build` works on a folder reached through a symlink.
- An app's page says "Updating…" under its title while a Computer takes a new release, and About shows the release it runs, what changed in it and when it was built.
