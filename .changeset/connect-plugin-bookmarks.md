---
'@kestack/connect-plugin-bookmarks': patch
---

The bookmarks Plugin is new. It saves any link on a Computer, fetches its title, description and icon, and lets you tag it, mark it read and find it again. Video links get "Save to Video".

- Its actions are `save_bookmark`, `list_bookmarks`, `search_bookmarks`, `set_read`, `set_tags` and `remove_bookmark`, for its UI and agents alike, and `watch`, for its UI.
- Saving answers at once and fetches the page in the background, best effort: five seconds and half a megabyte at most. A link already saved, however it is written, comes back instead of a second copy.
- A link to YouTube, Vimeo or a `.mp4`, `.webm`, `.mov` or `.m3u8` file is a video, and "Save to Video" opens the Video Plugin's page with `?add=<link>`.
- Its UI has a bar to paste a link into, search, and All, Unread and Videos, for the Computer picked from a list of every Computer that runs it. It keeps each Computer's links on this device, so a reload offline still shows them, read-only. A save, a read mark, tags and a removal show at once and go back, with why, if the Computer refuses them.
- It takes links shared from other apps on the phone: each is saved to the Computer picked, once one can be reached.
- The Computer it shows is named under its title, which opens the list of them. While that Computer is away the list stays, read-only, and a change it did not take says so on its own row, with Try again.
