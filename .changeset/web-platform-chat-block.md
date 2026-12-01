---
'@kestack/web-platform': patch
'@kestack/connect-plugin-bot': patch
---

The new UI has a Chat block. `Transcript` draws a conversation of thousands of messages a few at a time: it opens at the end, asks for older pages near the top (`onOlder`) and keeps what is on screen still as they arrive, measures each message as it grows, and never scrolls by itself; when the person sends (`pinned`), their message goes near the top with room for the reply under it, and a button goes back to the end. `Message`, `MessageActions` and `Writing` frame a message, and `Composer` with `ComposerTextarea` is the box at a chat's foot, with slots for an editor, attachments and chips, and Send or Stop. Bot's thread and composer are built from it, so its chats no longer follow a reply down.
