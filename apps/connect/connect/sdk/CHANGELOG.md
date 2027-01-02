# @kestack/connect-sdk

## 0.0.2

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Minor**

  - The first release on npm: the one package an App for Connect uses. `defineAppServer` and `defineAppUi` define its two halves, and `connect-app build` builds it, also outside this repo.
  - An App's contract is made of `collection`, `single` and `mutation`. Each is written once and becomes both what the App's UI asks and, when it has an `mcp` description, a tool for an AI. `appHandlersLayer` answers it, and `appReplica` keeps it on the device, followed as it changes, on every Computer.
  - A `collection` takes a `card`: the title, line and picture of one row, which the Assistant shows in a chat. The Service `Things` says which one the page's address names, and `Things.show` gives a thing the App opened itself an address of its own.
  - `defineAppCards` in `src/app-cards.tsx` draws an App's own cards, which are changed right in the chat, in Connect and in any AI's chat that draws MCP Apps. The SDK shows a change at once, puts back one that failed, and follows the theme.
  - An App on web-platform's components follows a finger and is felt on a phone with nothing to set: each press, change, swipe and toast is played as Connect's own. `Haptics` plays one more, by name or as a list of taps.
  - `AppTitle` is the App's title over the Computers it shows, with About and its updates. `Screen` fills the screen and answers Back, and `Updates` says whether the App is up to date.
  - An App's server can serve files from its data folder, in ranges, to its own UI, and the UI can keep them on the device.
  - It comes with a starter: a small App that keeps notes, which every new App made in Connect begins as.
  - An App can be used from its own folder, with nothing published: in Connect, **Add a Local App** and then **From a folder**. `connect.local` in its `package.json` says how to build one that is built another way.
  - `@kestack/connect-sdk/fake` runs an App on two Computers in the page, for its tests and Flows, and `fakeComputers` names them. `openAppServer` runs its real server in a test.
  - `defineAppServer` takes `migrations`, for an App whose table has more than one version. Each Computer moves its own data when the new App starts.
  - `offlineMutation` of `appReplica` keeps a change made while its Computer is away, and sends it once the Computer is back. `howSaved` says how far the changes of a row are.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`487284e`](https://github.com/pkishorez/monorepo/commit/487284edd88bfff8809aea0fb2ec3687ee80cf3a), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a), [`2a3dde1`](https://github.com/pkishorez/monorepo/commit/2a3dde147ca98d0ffac2954229a4355a079aab10), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/kabuki@0.0.9
  - @kestack/replica-toolkit@0.0.9
  - @kestack/rpc-toolkit@0.0.9
  - @kestack/std-toolkit@0.0.9
  - @kestack/use-gesture@0.0.9
  - @kestack/web-platform@0.0.9
