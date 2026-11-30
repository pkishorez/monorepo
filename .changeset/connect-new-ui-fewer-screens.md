---
'@kestack/connect-cloud': patch
'@kestack/connect-plugin-bot': patch
'@kestack/connect-plugin-todos': patch
---

The App and both Plugin UIs are drawn in the Web Platform's new UI, with fewer screens. Home lists the Plugins and, below them, the Computers; the Computers screen is gone, and a Computer's screen holds its Plugins' switches with a way into each one's Status and log. With no Computer yet, home walks through connecting one. On a phone, a swipe right goes back a screen and a swipe left forward; in bot, a swipe right from a chat shows the chats and a swipe left opens the last one again. bot never scrolls sideways: long words wrap. A new chat is one step in a drawer, on the first reachable Computer until another is picked, and can't be left while it starts; Change MCPs is a drawer too. todos shows the first reachable Computer's list without asking.
