---
'@kestack/capability-background-download': patch
---

`src` works in an app that loads a live site (`server.url`). The plugin's raw `src` now answers `{ url: string | null; type? }`, and a new `read({ id, offset, length })` returns a file in base64 chunks. On iOS, where an https page cannot load the `capacitor:` file URL, the plugin answers `url: null` and the service reads the file into a `blob:` URL. Android already serves the file on the page's own origin.
