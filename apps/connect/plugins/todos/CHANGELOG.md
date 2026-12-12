# @kestack/connect-plugin-todos

## 0.0.1

### Patch Changes

- [#160](https://github.com/pkishorez/monorepo/pull/160) [`fd9250c`](https://github.com/pkishorez/monorepo/commit/fd9250cad94c265f6fbec27e3df3f92e614571cf) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The todos Plugin keeps a short list of to-dos on each Computer, and its Plugin UI shows every Computer that runs it in a sidebar and the to-dos of the one picked.

  **Breaking**

  - Its Plugin UI is its own site, `todos-plugin.<zone>`, opened by the kit's page runtime. It is no longer drawn in the Hub, and has no nested panel and no page per Computer.
  - It runs once on a Computer, so its sidebar lists Computers, not Instances. A to-do saved on this device under an Instance is fetched again from its Computer; a pick remembered as an Instance falls back to the first reachable Computer.
  - Its Version Log is `versions.json`, every hash of `releases.json` kept, each with the Minimum CLI it needs as `minCli`.

  **Minor**

  - It is back, on the new Plugin model. Its server and Contract work as before: the Plugin API (`Watch`, `Add`, `SetDone`, `Remove`, `Assets`) and the MCP tools act on the same to-dos.
  - Its Plugin UI lists every Computer that runs todos in a sidebar, each with its open count and whether it can be reached, and shows the to-dos of the one picked, which is where a new to-do goes. The page remembers the pick; on a phone the sidebar is a drawer opened from the page's title, and with one Computer there is no sidebar.
  - The to-dos are kept on the device. While a Computer is away, its to-dos stay in the list, read-only, under a banner that names it. Offline, the whole list is read-only.
  - The page is laid out by the kit's `PageShell`. Its title is the picked Computer, with a chevron that opens the drawer, and under it how many to-dos are left.
  - The to-dos are spacious rows with a round checkbox and no lines between them. Done to-dos fold under a Done line with their count, closed until you open it.
  - In the drawer, the Computer shown is filled and has a check, and each shows its open count and whether it can be reached.
  - With no to-dos, the page says so in the middle of the screen and where a new one is kept. While a Computer is away or the device is offline, the banner alone says why nothing can be added.
  - The composer sits in `PageShell`'s dock, so on an iPhone Home Screen app it no longer leaves a gap above Connect's tab bar. It is one rounded field, in 16px text on a phone so iOS doesn't zoom, with a round Add button inside it that appears once you type. Enter adds too, and `N` focuses it.
  - Checking a to-do fills its circle and strikes its title through, then it leaves the list a moment later; uncheck it within that moment and it stays. A new to-do fades in at the top. The rows around one that leaves or arrives slide into place, and nothing animates when the page opens or another Computer is picked. Under reduced motion only the fades remain.
  - Swipe a to-do to the left, or press Delete, to remove it. A row has no remove button. Swipe right from anywhere on the page to open the sidebar of Computers.
  - Its sidebar opens with Connect's own gestures, so a swipe right opens it the same as in the rest of the Hub.
  - It uses no other Plugin: its Contract says `uses: []`.
  - Its Plugin Server declares its `todos` table, and its Version carries the table's snapshot.
  - `pnpm dev` opens its Plugin UI in fake mode on three fake Computers.

- Updated dependencies [[`efe2093`](https://github.com/pkishorez/monorepo/commit/efe209305d39924cdf7acc9e2e762b59ca007dbe), [`c6b681c`](https://github.com/pkishorez/monorepo/commit/c6b681cb3a42c21e4065932385fc494496a7eb45), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`5e4327d`](https://github.com/pkishorez/monorepo/commit/5e4327d23d602474dc689e2200c61ba6d81f1bba), [`d247923`](https://github.com/pkishorez/monorepo/commit/d24792365389f23988fae1658ea3d719fef87f5c), [`232dc20`](https://github.com/pkishorez/monorepo/commit/232dc20f92a0dc91ed51c498f241b68f84526790), [`b4300b5`](https://github.com/pkishorez/monorepo/commit/b4300b5580fecfbb74f34c11d01f75c22dfa14e9), [`9e87206`](https://github.com/pkishorez/monorepo/commit/9e872062be186783f13fcba18800d6e3600814af), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`35b3265`](https://github.com/pkishorez/monorepo/commit/35b32658a6d6cdb8bf9855cc639d9c0d69d47c42), [`7f748ad`](https://github.com/pkishorez/monorepo/commit/7f748ad9376365c22ba5146b2a8c4f11aa45bfa4), [`7d24537`](https://github.com/pkishorez/monorepo/commit/7d2453794c6156501daca47fa1b794dabb8cea3a), [`5648389`](https://github.com/pkishorez/monorepo/commit/564838942759923eb0d3bce3738b5c578ad43dc5), [`2b60c11`](https://github.com/pkishorez/monorepo/commit/2b60c11e1a5ee00630532f477b1ae0585922616e), [`e2b164c`](https://github.com/pkishorez/monorepo/commit/e2b164c318b3134a223a396e786bda14bffdefe2), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`e2b164c`](https://github.com/pkishorez/monorepo/commit/e2b164c318b3134a223a396e786bda14bffdefe2), [`268ef59`](https://github.com/pkishorez/monorepo/commit/268ef59c3fdaed1a40d73e8f39b05b226392c9ee), [`ca372b0`](https://github.com/pkishorez/monorepo/commit/ca372b0c216e326de8de2e217405bbb81b63875d), [`a7b22ee`](https://github.com/pkishorez/monorepo/commit/a7b22eecf0ce3cc4be2677ff71efb8b75f6606de), [`3ea3c49`](https://github.com/pkishorez/monorepo/commit/3ea3c49293c4259f7f3bc1a5838bae77c1741cf3), [`eb4b4c2`](https://github.com/pkishorez/monorepo/commit/eb4b4c232008ae8c6b4273750190092872b4a6dc), [`79c91a8`](https://github.com/pkishorez/monorepo/commit/79c91a8942933968a8fa7f9599ecd9b41414716c), [`ec11b6b`](https://github.com/pkishorez/monorepo/commit/ec11b6b796b52cecdb0cad4f59fa215498bace89), [`df68597`](https://github.com/pkishorez/monorepo/commit/df68597356be71dff36d2da4b429018d577327a4), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/connect-plugin@0.0.7
  - @kestack/kabuki@0.0.6
  - @kestack/web-platform@0.0.7
  - @kestack/std-toolkit@0.0.7
  - @kestack/use-gesture@0.0.3
