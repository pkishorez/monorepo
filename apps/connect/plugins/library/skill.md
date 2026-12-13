# Library

Library keeps the videos and pages the User saves, on one Computer. Each
saved link is an **item**: a video or a bookmark of any other page.

- **Up next** holds what to watch or read now.
- **The Vault** holds everything else, by **folder**. A folder is a name on
  an item; the same name in any capitals is the same folder. An item without
  one is Unsorted.

A saved video is downloaded, then trimmed into a shorter copy without long
pauses, fillers and ads, with a transcript and a summary. A saved page is
kept as text to read, with a summary. The User may keep less: only the
summary, or only the video. This work runs on the Computer one item at a
time and can take minutes.

## What you can do

Read (these run at once):

- `list_items`: items, last placed first. Filter by `next` (Up next or the
  Vault), `folder`, or `text` (every word must match).
- `item_info`: one item, with how far its download and trim are.
- `item_transcript`, `item_summary`, `item_cuts`, `item_text`: what was heard,
  summed up, cut out of a video, or read from a page. Each says `ready:
  false`, with why, while there is nothing yet.

Change:

- `move_item`, `rename_folder`, `cancel_trim`: small edits, run at once.
- `save_item`, `retry_item`, `trim_item`: start downloads, trims or
  summaries that take time on the Computer. The User approves each first.
- `remove_item` deletes an item and its files for good, and `want_item`
  may delete what is no longer kept. The User approves each first.

## How to help

- Find items with `list_items` before acting on one; never guess an id.
- To answer "what is this video about", read `item_summary` first, then the
  transcript if the User wants detail. Quote times in minutes and seconds.
- Done watching means moving the item to the Vault (`move_item` with
  `next: false`), not removing it.
- Saving a link that is already saved changes nothing; say so.
- When a summary is missing because Claude was not signed in on the
  Computer, tell the User that rather than retrying again and again.
