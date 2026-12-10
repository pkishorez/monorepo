---
'@kestack/connect-plugin-bookmarks': patch
---

The bookmarks Plugin is new. It saves any link on a Computer, fetches its title, description and icon, and lets you tag it, mark it read and find it again. Video links get "Save to Video".

- Its actions are `save_bookmark`, `list_bookmarks`, `search_bookmarks`, `set_read`, `set_tags` and `remove_bookmark`, for its UI and agents alike, and `watch`, for its UI.
- Saving answers at once and fetches the page in the background, best effort: five seconds and half a megabyte at most. A link already saved, however it is written, comes back instead of a second copy.
- A link to YouTube, Vimeo or a `.mp4`, `.webm`, `.mov` or `.m3u8` file is marked as a video, and "Save to Video" opens the Video Plugin's page with `?add=<link>`.
- Its UI has a bar to paste a link into, search, and All, Unread and Videos. Each Computer that runs it is in a sidebar, and one that is away shows its last links on this device, read-only.
- With one Computer, a link no longer stops the page from drawing: its swipe needed a gesture provider that only the list of several Computers gave.
