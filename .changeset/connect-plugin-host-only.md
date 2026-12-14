---
'@kestack/connect-plugin': patch
---

A Plugin page now runs only inside Connect, and reaches everything outside its frame through the Hub. The kit lives in private packages (`@kestack/connect-plugin-server`, `@kestack/connect-plugin-ui` and the contracts), and `@kestack/connect-plugin` bundles them into its own files, so it installs with no private package.

- `mount(root, { port?, host?, transport?, reload? })` connects to the Hub: given a `port`, it speaks `HostRpc` over it; otherwise, inside a frame, it posts `FrameConnect` to its parent with a fresh `MessagePort`. Outside a frame, with no `host` or `transport`, it says the page runs only inside Connect. A start that fails posts `FrameFailed`. `onReady` is gone; the page tells the Hub it is drawn with `Drawn`.
- Calls, streams, files, file links, the phone, chat and the account's Computers all go through the Host. `Plugin.client`, `Plugin.replica` and `Plugin.mutation` encode with the Plugin's own schemas and send the Hub opaque payloads.
- The page keeps its Replicas in memory when the Hub says its storage is `ephemeral`, and in OPFS when it says `persistent`.
- `Plugin.appUrl`, the direct door, the subdomain helpers and the `/#keep` and cookie fetches are gone. A file's link is the one the Hub gives. `Transport.reload` fails with `NOT_RESTARTED`, since the Hub has no restart call yet.
- `fakeHost` gains `account`, `storage`, `computers`, `onCall`, `onStream`, `onReadFile` and `onFileLink`, and loses `framed`, `fetch` and `page`. Its file links are `fake-files://<computer>/<path>`. `Transports.fake` no longer needs a `protocol`.
