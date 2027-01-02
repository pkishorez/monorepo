---
'@kestack/connect-contracts': patch
---

**Minor**

- The first release to production: what each part of Connect may ask another, one contract for each two. Every call between two parts is named `Category.Verb`: `Get` reads once, `Watch` streams what is true now, and `Hold…` lasts while it is open.
- Each contract has a revision, 1, 2, 3, counted from what production answers, and a break is refused. An old call moves to `deprecated.ts`, where it answers whoever was built with it for ever.
- Each part remembers the revisions it was built with, asks the others for theirs, and says which one must be updated when they no longer fit.
- `Cards.Page` gives the page an App draws its cards in, and `Cards.Call` passes on what such a card asks its own App.
- `Haptics.Play` takes `light`, `firm`, `success`, `warning`, `error`, or a list of taps.
- An App's id can never name a folder outside it: every part refuses any id but lowercase letters, digits and dashes.
- A Computer that is offline may say `isStarting`: it will be back by itself in about a minute.
- `Favourites.Get`, `Favourites.Save`, `Favourites.Move` and `Favourites.Remove` keep the models a User starred for the Assistant, in order.
- `UploadsCalls`, on a WebSocket of its own and in binary, takes the files of a message in parts. `Chats.Links` gives each file or picture a chat shows an address that ends.
