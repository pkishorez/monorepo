# @kestack/connect-ui

## 0.0.2

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Minor**

  - The first release to production: Connect's screens, released with the Connect server they talk to and kept on the device, so they open offline.
  - Computers opens on your Computer: its Apps, its accounts, its favourite models, and a way to bring another. With more than one it lists them. Pressing an App opens its settings, and removing one happens at once, with Undo.
  - A Computer lists its Local Apps apart: those that run, those that are stopped, and those whose code is there and not added. **Add a Local App** makes a new one with the Assistant, or takes one from a folder, and both show the same card first. Removing one never deletes its code.
  - Another Computer shows up by itself while you wait for it.
  - Add an account of Claude, ChatGPT, Grok, GitHub Copilot, OpenCode Go, Gemini or another provider, from any device: with a sign-in, or with a key. Connect says so once it is connected. Its page says what is left of its usage, and installs or updates Claude Code when that is needed.
  - One page has your favourite models, and a tab for each account with its models to star. The first favourite starts every new chat, each with the thinking and speed you gave it, and they follow you to every device.
  - An App shows all your Computers together, or the one you pick. It opens and works with no network, and may fill the screen.
  - The Assistant has your chats. It remembers what you tell it, and shows things of your Apps as cards: press one, and the App opens on it. Todos are ticked right in the chat. A long card opens in full, and an older one folds to a line.
  - You can talk to the Assistant. Your words show as you say them, on the device and with no network, and nothing is sent until you send it. Send at once, before the words are even there, or keep them to fix a word or say more. Throw away what you just said, with Undo. A phone call ends it, and keeps what you said. Typed and spoken words are one text.
  - Talk says “Starting…” until the microphone truly hears you, then “Listening…”, and you feel it. A microphone that does not start says so, with **Try again**.
  - Keep talking while you look at something else: what you were saying stays in its chat, and a small bar takes you back to it.
  - What the Assistant asks takes the place of the message box, one question at a time. Swipe or press **Next**, pick, type or talk, and leave any open: the last one says which, and takes you there. Make it small to read the chat behind it. Your answers stay in the chat. Answered while the Computer is away, they wait “In queue”, and say “Not sent” when they come too late.
  - Say more while the Assistant works: it reads that at its next step. One **Stop** ends it all, and the chat says what was stopped and what was not read any more.
  - A chat opens at its end and scrolls without a jump, however long it is. What you send glides to the middle and its answer is followed until you scroll, and a round button brings you back down, with a dot when there is something new. A card opened in full stays open while its answer goes on.
  - What the Assistant does is one line, how many steps and how long, that counts up while it works. After a restart the time ends where the work did, and while its Computer is away none is said. The pictures it looked at are in a row under it.
  - An agent that the Assistant asks for help is a row of its own. Press it to see all it says and does, live, and an agent that one asked in turn. Back goes up one, to where you were. One that failed says why at its end.
  - The Assistant shows pictures, videos and files of its Computer right in the chat, on any device. What is not there any more says so, and a video pauses when you leave it.
  - Add almost any file to a message, up to 2 GB: with **+**, by pasting it or by dropping it on the chat. Each uploads at once and shows how far it is.
  - Press Send before the files are there: the message goes by itself once they are, also when you leave the chat, and until then **Cancel** gives you its words and files back.
  - An upload goes on where it was after the line dropped, the Computer was away, or Connect was closed. A file the device could not keep is asked for again.
  - Each account shows the real logo of its provider.
  - Beside a chat's field is its model, by its name and its account's mark. It opens your favourites on all your Computers, grouped by Computer, with a tab for each account and its models, where a star keeps one. Each tab says how much of that plan is left and when it is full again, and each favourite how much its account has left, asked anew each time you open it. A chat keeps what it has.
  - Under the models is which Apps the Assistant may use in that chat, each with a switch. All are on, also one you add later. It can be changed at any time, and counts from the next message.
  - Every place has an address: each screen, chat, App, and thing in an App. Back goes up, Forward goes down again, a reload stays where you are, and a link opens the same place on any device you are signed in on.
  - Updating Connect updates its Apps with it, and each App can be updated on its own. **Update** says first what will restart, and only what changed restarts.
  - What is not well says so in words, and an update is one amber dot. Red is kept for what failed.
  - Everything pressed sinks and is felt on a phone, once for each touch, in the Apps too: firm for a button, light for something small. **Haptics** in Settings turns that off, on each device, and **Reduce motion** keeps things still, in the Apps too. Connect makes no sound.
  - Removing an App, and archiving or deleting a chat, says so in a toast, with Undo, and so does what went wrong.
  - Your chats are one list: those that wait for you first, then those at work, also when only a job of theirs still runs. Swipe one left, or press its button, to archive it, or archive all that are finished at once. **Archived** keeps them to read, bring back, or delete for good.
  - An App opens and updates behind a loader of its own, and shows once all of it is ready. The tab bar stays.
  - When Connect has an update, **Update** waits at the top of the Computers. A Computer that restarts says "Starting…", and nothing on its page moves while it is away.
  - An App that fails says how: its download failed, it crashed, or it showed nothing. **Try again** opens it again, and a Local App that crashed has **Reload** right there.
  - What you say to the Assistant while its Computer is away waits in its chat as “In queue”, also after a reload, and is sent once the Computer is back. So does a new chat.
  - What you change while your Computer or the internet is away waits too, and is saved once it is back: an App, a Favourite, an account's name, a chat's name or model, a Computer you stop. Its own row says “In queue”, a check lands once it is saved, and an ⓘ says why one was refused, with **Try again** and **Discard**.

- Updated dependencies [[`df06630`](https://github.com/pkishorez/monorepo/commit/df06630180587264db2e681463d02be76e944446), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`2f78a98`](https://github.com/pkishorez/monorepo/commit/2f78a987e54ac03ccde9009ce67b60da1df1a959), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`567fe65`](https://github.com/pkishorez/monorepo/commit/567fe654ad7202d176b536d7912dcd8611f2d9c9), [`487284e`](https://github.com/pkishorez/monorepo/commit/487284edd88bfff8809aea0fb2ec3687ee80cf3a), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`2a3dde1`](https://github.com/pkishorez/monorepo/commit/2a3dde147ca98d0ffac2954229a4355a079aab10), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/ai-toolkit@0.0.9
  - @kestack/auth-toolkit@0.0.9
  - @kestack/connect-contracts@0.0.2
  - @kestack/connect-sdk@0.0.2
  - @kestack/devtools-kabuki@0.0.20
  - @kestack/kabuki@0.0.9
  - @kestack/plugin-downloads@1.0.1
  - @kestack/plugin-haptics@2.0.1
  - @kestack/plugin-voice@1.0.1
  - @kestack/replica-toolkit@0.0.9
  - @kestack/rpc-toolkit@0.0.9
  - @kestack/use-gesture@0.0.9
  - @kestack/web-platform@0.0.9
  - @kestack/connect-bring-computer@0.0.1
