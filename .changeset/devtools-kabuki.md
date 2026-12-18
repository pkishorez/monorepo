---
'@kestack/devtools-kabuki': patch
---

First release on npm. `@kestack/devtools-kabuki` connects a Kabuki app to DevTools, and shows the Inspector beside the app in its own page.

**Minor**

- `/app`: `connect` is an Attachment that dials DevTools. `KabukiInspector` shows the Inspector beside a running app, and `KabukiDevtools` full screen over it. It loads the first time it opens and leaves the app untouched.
- The Inspector is one Board of the app's Instances over its Timeline. Pick a Step to read it, preview it in the app, or Fork from it. Send any Message from a form.
- Give `connect` a `FakeWorld` to run its Fakes' controls and play its Stories.
- `/mini` is a small DevTools an app shows inside itself: pick a Story, read what it is for, and play it.
- `/dock` docks devtools beside a page, and `/viewers/*` has the `json`, `diff-viewer` and `source-viewer` viewers. Both moved here from `@kestack/web-platform`.
- `/devtools` is what the DevTools app and server are built on: `KabukiSession`'s ten calls, `remote` and `kabukiRoutes`. An app DevTools itself serves connects with no `url`.
