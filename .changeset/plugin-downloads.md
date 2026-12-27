---
'@kestack/plugin-downloads': patch
---

`Downloads`, files an app downloads and keeps: `start`, `pause`, `resume`, `remove`, and `list`, a stream of the whole list at each change. `url` opens a file in a player, `file` gives it as a `Blob` and `read` its bytes. `start` again with a new `url` goes on from a file's new address. In the iOS and Android apps downloads go on in the background, into files the system never clears; in a browser they run while a page is open and carry on at the next visit. Removing a file stops its download in every open page. `@kestack/plugin-downloads/fake` is the same service for a Kabuki FakeWorld.
