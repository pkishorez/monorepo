---
'@kestack/plugin-downloads': patch
---

**Minor**

- A new plugin: `Downloads`, files an app downloads and keeps, with `start`, `pause`, `resume`, `remove`, and `list`, a stream of the whole list at each change. `url` opens a file in a player, `file` gives it as a `Blob` and `read` its bytes.
- In the iOS and Android apps downloads go on in the background, into files the system never clears. In a browser they run while a page is open and carry on at the next visit.
- `start` again with a new `url` goes on from a file's new address. Removing a file stops its download in every open page.
- `@kestack/plugin-downloads/fake` is the same service for a Kabuki FakeWorld.
