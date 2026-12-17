---
'@kestack/connect-hub': patch
---

The Hub, Connect's own app, is rewritten: your Computers, a tab for each app, and Settings.

- Each Computer is a card with its apps as icons, whether it is online, and the one thing that needs you. Tap an app to stop, start, reload or remove it, and add another from a drawer. Tap a Computer to open its page, rename or remove it, and swipe right to go back. "+" connects another.
- Pull the Computers down to check them again at once.
- Each app opens in its tab and keeps its place while it restarts or updates. One that can't open says why, with one button.
- Settings turns apps on or off per Computer, switches accounts, picks the theme, and shows and clears what this device keeps.
- The Hub and every app open offline from what this device keeps. Each account's data is kept apart and deleted once it signs out.
- The Hub moves to a new build by itself. In the phone apps it says when one is ready, with Restart to move at once.
- On staging and a preview it shows the command that runs the CLI built with it.
- On an iPhone an app's saved data no longer goes an hour after the last tap. Connect's phone apps have a new address for this, so sign in once more.
- In the phone apps it signs in through the system's sheet, buzzes, notifies, downloads with Connect closed, and opens links shared from other apps. The tab bar slides away while an app takes the whole screen, and it tells each app how far the keyboard reaches into its page, so the page makes the room and its header stays still.
- Its data now lives in `@kestack/replica-toolkit`. The last tab and the permissions accepted for each app start again once.
- A Chat from a Computer with a newer CLI still opens: a kind of Chat event the Hub does not know is skipped, never an error.
