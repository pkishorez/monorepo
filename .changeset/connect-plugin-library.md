---
'@kestack/connect-plugin-library': patch
---

The library Plugin is new. It keeps your videos and bookmarks from every Computer in one place.

- Save any link with the + button or by sharing it from the phone. Whether it is a video or a bookmark is told from the link, and you can change it.
- What you save goes in Up next. Once it is done it moves to the Vault, and a toast lets you pick its folder or undo it. A video that ends is done by itself.
- A folder is only a name, so the same name on two Computers is one folder.
- All Computers show together, or one you pick. What an offline Computer keeps is dimmed.
- Choose what to keep of a link: "Get it ready", "Just the summary", or "Just the video". Change it later from the item's menu, or from the toast of a link you shared.
- A ready video is downloaded with yt-dlp, then cut shorter without long pauses, fillers and ads, with a summary and a transcript. When in doubt it cuts nothing, and the original always stays.
- A bookmark opens as its own page, filling the phone, with Done under it and its summary and text one tap away. Where its site does not allow that, its text shows instead.
- On a phone, swipe between Up next and the Vault, swipe a row right for Done or left to put it back in Up next, and swipe a page right to go back.
- Hold a row or a folder, or right-click it, for what you can do with it.
- "What was cut" shows everything that was taken out, each with why, and plays it.
- Keep the short version or the full video on this device, or a bookmark's text, each with its summary, for when its Computer is away.
- Agents can do all of this too: `save_item`, `list_items`, `item_info`, `move_item`, `rename_folder`, `retry_item`, `remove_item`, `want_item`, `trim_item`, `cancel_trim`, `item_transcript`, `item_summary`, `item_text` and `item_cuts`.
