# @kestack/connect-ui

## 0.0.3

### Patch Changes

- [#184](https://github.com/pkishorez/monorepo/pull/184) [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Minor**

  - The first release to production: the Cloud UI signs you in, keeps your accounts, downloads Connect's screens, checks them and shows them. Until a first Computer is connected, it says how to connect one.
  - It is a website, and an iOS and an Android app that sign in with the system's sheet and update themselves from the site. They carry the haptics plugin, so what you press in Connect is felt, and the voice plugin, so Connect can listen when you ask it to.
  - When Connect itself breaks, its page offers **Reset Connect**: it gets the newest Connect, clears Connect's own copies on the device, and reloads. No App data is lost.
  - Signed out, it opens on a globe that turns past your Computers, each held on the line of one phone. Touch it and it ripples. The theme is picked at its top right.
  - Signed in, the globe's Computers gather in the phone, which says how far along Connect is and then opens into it. When Cloud can't be reached it says so and keeps trying, and after a while it offers **Sign out**.
  - Signing out leaves nothing of the account on the device, its voice recordings included, and neither does a sign-in that expired.
  - It opens from its saved copy at once, even when a new version can't be downloaded. A version that is broken on people's devices can be cleared from all of them with the next one.
  - Local development signs in without Google.
  - Connect opens, updates and reloads behind one loader, the same as its splash screen on iOS and Android, and shows only once all of it is ready.
  - Connect that has not started after 30 seconds says so, and is tried again with a press.
  - Signing out also deletes the messages that still wait for a Computer.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`eda6148`](https://github.com/pkishorez/monorepo/commit/eda6148e102907128d1f3788ebdcfcbab0d6e658), [`2f78a98`](https://github.com/pkishorez/monorepo/commit/2f78a987e54ac03ccde9009ce67b60da1df1a959), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`567fe65`](https://github.com/pkishorez/monorepo/commit/567fe654ad7202d176b536d7912dcd8611f2d9c9), [`e3fafb4`](https://github.com/pkishorez/monorepo/commit/e3fafb4242eea7a9553a61a0d72f1d4bea36f22c), [`487284e`](https://github.com/pkishorez/monorepo/commit/487284edd88bfff8809aea0fb2ec3687ee80cf3a), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`2a3dde1`](https://github.com/pkishorez/monorepo/commit/2a3dde147ca98d0ffac2954229a4355a079aab10), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/auth-toolkit@0.0.9
  - @kestack/connect-contracts@0.0.2
  - @kestack/devtools-kabuki@0.0.20
  - @kestack/kabuki@0.0.9
  - @kestack/plugin-accounts@1.0.1
  - @kestack/plugin-downloads@1.0.1
  - @kestack/plugin-haptics@2.0.1
  - @kestack/plugin-voice@1.0.1
  - @kestack/plugin-web-update@1.0.1
  - @kestack/replica-toolkit@0.0.9
  - @kestack/rpc-toolkit@0.0.9
  - @kestack/use-gesture@0.0.9
  - @kestack/web-platform@0.0.9
  - @kestack/connect-bring-computer@0.0.1
  - @kestack/brand@0.0.0

## 0.0.2

### Patch Changes

- Updated dependencies [[`b7d0b76`](https://github.com/pkishorez/monorepo/commit/b7d0b7610a1f878f279ab0aa79be0ede095c3c0d), [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5)]:
  - @kestack/devtools-kabuki@0.0.19
  - @kestack/kabuki@0.0.7
  - @kestack/replica-toolkit@0.0.8
  - @kestack/rpc-toolkit@0.0.8
  - @kestack/web-platform@0.0.8
  - @kestack/connect-contracts@0.0.1

## 0.0.1

### Patch Changes

- [#174](https://github.com/pkishorez/monorepo/pull/174) [`7249798`](https://github.com/pkishorez/monorepo/commit/7249798e0dc26e707c92ee74004bff1e0e0c52c7) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: the Connect UI. For now it shows what it is, what each part it asks says, and the Todos app.
- Updated dependencies [[`5df30fa`](https://github.com/pkishorez/monorepo/commit/5df30fac387bc221dc17761d7a272c5988e3233b), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`efacd4d`](https://github.com/pkishorez/monorepo/commit/efacd4d39df4e0755c922bd76c9b940207981b9d), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/connect-contracts@0.0.1
  - @kestack/devtools-kabuki@0.0.18
  - @kestack/kabuki@0.0.6
  - @kestack/replica-toolkit@0.0.7
  - @kestack/rpc-toolkit@0.0.7
  - @kestack/web-platform@0.0.7
