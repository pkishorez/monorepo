---
'@kestack/devtools-kabuki': patch
---

First release on npm. `@kestack/devtools-kabuki` connects a Kabuki app to DevTools, and shows DevTools in a drawer over the app.

**Minor**

- `/app`: `connect` is an Attachment that dials DevTools. `KabukiDevtools` puts DevTools in a drawer over a running app, and `KabukiPanel` draws the same where you place it. It is loaded apart from the app, and leaves the app untouched.
- The Outline shows the app's Actors as a tree. Each says how many of its actions can run now and opens them, and can have a box drawn around it on the page. Give a Message a `title` for its button to read well.
- Give `connect` and the drawer a `FakeWorld` to run its Fakes' controls, play its Stories and start everything over.
- Remote says whether DevTools sees the app, and opens its page there.
- `/styles.css` is the drawer's styles: import it after the Web Platform's.
- `/devtools` is what the DevTools app and server are built on: `KabukiSession`'s calls, `remote`, `kabukiRoutes`, and `Devtools`, the drawer's Actor. An app DevTools itself serves connects with no `url`.
- A Kabuki Session that stops answering stays in `/kabuki/sessions`'s `watch` for a minute with its `leftAt`, unless it comes back. `list` and the MCP tools still give only those that answer.
