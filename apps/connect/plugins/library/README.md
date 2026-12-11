# @kestack/connect-plugin-library

The library Plugin: videos and bookmarks from every Computer in one place, what is up next and a Vault of folders, each video cut shorter and each summed up on the Computer that keeps it

## Big picture

Save any link, watch or read it soon, and keep what is worth keeping. A saved
link, a video or a bookmark, is an **item**. It is in **Up next** until it is
done, then in the **Vault**, under one folder or Unsorted. That is the whole
model, two fields on one `library` table: `next` and `folder`. A folder is
only its name, so one name on two Computers is one folder, and it exists while
something is in it. Why is in
[ADR 0059](../../docs/adr/0059-one-library-for-videos-and-bookmarks.md); the
words are in [../../CONTEXT.md](../../CONTEXT.md). It is built on
[`@kestack/connect-plugin`](../../plugin/README.md) and laid out as every
Plugin is.

Each Computer keeps its own items. Its server answers a save at once, then
works. `want` says what is kept, and can be changed later:

| `want`     | A video                                                             | A bookmark              |
| ---------- | ------------------------------------------------------------------- | ----------------------- |
| `ready`    | The video, a shorter copy of it, a transcript, a summary, the cuts  | Its text and a summary  |
| `summary`  | A transcript and a summary; only its sound is downloaded, then gone | A summary               |
| `download` | The video as it is                                                  | No such choice: `ready` |

yt-dlp downloads a video, one at a time; ffmpeg, a speech model that runs on
the Computer, and Claude Code trim it and sum it up. A trim that saves less
than 3% leaves no shorter copy. Without Claude a video
still loses its pauses and fillers, and the item says what is missing. Work a
restart cut short is taken up again. An item's Files are in `items/<id>/`, and
deleting it deletes them.

Its UI shows every Computer together (`shows: 'all'`), or one that is picked.
`Library` is the root Actor: the two tabs, the add form and the Vault. It
places a `Rows` for each Computer, which holds that Computer's items in a
Replica, so they show offline too, and an `Opened` for the item on screen. The
items of a Computer that is away are dimmed, except what is kept on this
device: a video, short or full, with its summary and transcript, or a
bookmark's text and summary.

An open bookmark is its own page, in a frame, when its site allows that, with
its summary and text in a drawer over it. The Computer checks the page's
headers as it reads it, and keeps the answer as `framed`. Where the site does
not, or there is no internet, its text shows instead. The frame is sandboxed,
so the page cannot move the app. On a phone the Hub hides its tabs meanwhile,
asked with the kit's `useWholeScreen`.

On a phone it is swiped: between Up next and the Vault; a row in Up next to
the right for Done, a row in a folder to the left to put it back in Up next;
and an item or a folder to the right to go back. Each has a button too, and
the video keeps its own touches for its seek bar.

## Usage

### Test it

```sh
pnpm -F @kestack/connect-plugin-library test
```

- `tests/server.test.ts` and `tests/trim.test.ts` run the server with
  `Plugin.test` over fake tools: saving, moving, folders, the queue, trims,
  failures, and a restart.
- `tests/plan.test.ts` plans cuts on made-up quiet, noisy and music audio.
- `tests/tables.test.ts` keeps the `library` table safe to ship against its
  snapshot.
- `ui/actor-library/tests/` plays every Story on fake Computers, each running
  the real server in memory.

### Check it before a Release

```sh
pnpm -F @kestack/connect-plugin-library check
```

- It checks types, runs the tests, builds `dist/package/`, and checks
  `tables.json` against the last build.
- A Computer needs yt-dlp and ffmpeg to start it, and Claude Code, signed in,
  for summaries and for cutting ads and filler talk.
