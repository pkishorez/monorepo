# @kestack/connect-contracts

## 0.0.2

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Minor**

  - The first release to production: what each part of Connect may ask another, one contract for each two. Every call between two parts is named `Category.Verb`: `Get` reads once, `Watch` streams what is true now, and `Hold…` lasts while it is open.
  - Each contract has a revision, 1, 2, 3, counted from what production answers, and a break is refused. An old call moves to `deprecated.ts`, where it answers whoever was built with it for ever.
  - Each part remembers the revisions it was built with, asks the others for theirs, and says which one must be updated when they no longer fit.
  - `Cards.Page` gives the page an App draws its cards in, and `Cards.Call` passes on what such a card asks its own App.
  - `Haptics.Play` takes `light`, `firm`, `success`, `warning`, `error`, or a list of taps.
  - An App's id can never name a folder outside it: every part refuses any id but lowercase letters, digits and dashes.
  - A Computer that is offline may say `isStarting`: it will be back by itself in about a minute.
  - `Favourites.Get`, `Favourites.Save`, `Favourites.Move` and `Favourites.Remove` keep the models a User starred for the Assistant, in order.
  - `UploadsCalls`, on a WebSocket of its own and in binary, takes the files of a message in parts. `Chats.Links` gives each file or picture a chat shows an address that ends.

- Updated dependencies [[`df06630`](https://github.com/pkishorez/monorepo/commit/df06630180587264db2e681463d02be76e944446), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`487284e`](https://github.com/pkishorez/monorepo/commit/487284edd88bfff8809aea0fb2ec3687ee80cf3a), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1)]:
  - @kestack/ai-toolkit@0.0.9
  - @kestack/auth-toolkit@0.0.9
  - @kestack/replica-toolkit@0.0.9
  - @kestack/rpc-toolkit@0.0.9

## 0.0.1

### Patch Changes

- [#173](https://github.com/pkishorez/monorepo/pull/173) [`5df30fa`](https://github.com/pkishorez/monorepo/commit/5df30fac387bc221dc17761d7a272c5988e3233b) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: every contract between the parts of Connect, each open only to the part that answers and the part that asks, and each with its own version, checked against production.
