---
'@kestack/connect-plugin-library': patch
---

The library Plugin is new. It keeps your videos and bookmarks from every Computer in one place.

- Save any link with the + button or by sharing it from the phone. Whether it is a video or a bookmark is told from the link, and you can change it.
- What you save goes in Up next. Once it is done it moves to the Vault, and a toast lets you pick its folder or undo it. A video that ends is done by itself.
- A folder is only a name, so the same name on two Computers is one folder.
- All Computers show together, or one you pick. What an offline Computer keeps is dimmed. A video kept on this device still plays.
- A video is downloaded with yt-dlp, then cut shorter without pauses, fillers and ads, with a summary, chapters and a transcript. "Just download" skips all that. The original always stays.
- On a phone, swipe between Up next and the Vault, swipe a row right for Done or left to put it back in Up next, and swipe a page right to go back.
- Hold a row, or right-click it, for everything you can do with it.
- Cuts shows everything that was taken out, each with why, and plays it.
- A bookmark gets a summary of its page.
- Agents can do all of this too: `save_item`, `list_items`, `item_info`, `move_item`, `rename_folder`, `retry_item`, `remove_item`, `trim_item`, `cancel_trim`, `item_transcript`, `item_summary` and `item_cuts`.
