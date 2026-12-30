---
'@kestack/connect-ui': patch
---

**Minor**

- The first release to production: Connect's screens, released with the Connect server they talk to and kept on the device, so they open offline.
- Computers shows each Computer with how it is and a tile for each of its Apps. Removing an App happens at once, with Undo, and keeps its data. The agents on a Computer are set up on its page.
- An App shows all your Computers together, or the one you pick. It opens and works with no network, and may fill the screen.
- The Assistant has its chats, what is **Scheduled** and its **Memory**. It shows things of your Apps as cards: press one, and the App opens on it.
- Every place has an address: each screen, chat, App, and thing in an App. Back goes up, Forward goes down again, a reload stays where you are, and a link opens the same place on any device you are signed in on.
- Connect and each App are updated on their own. **Update** says first what will restart, and only what changed restarts.
- What is not well says so in words, and an update is one amber dot. Red is kept for what failed.
- Everything pressed sinks and is felt on a phone, once for each touch, in the Apps too: firm for a button, light for something small. **Haptics** in Settings turns that off, on each device. Connect makes no sound.
- Removing a chat, an App or an agent says so in a toast, with Undo, and so does what went wrong.
- An App opens and updates behind a loader of its own, and shows once all of it is ready. The tab bar stays.
