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
`Library` is the root Actor: the two tabs and the Vault. Adding is the
kit's chat: `save_item` and the other asking actions show Cards from
`view/cards.tsx`, and a link in `?add=` is saved straight to Up next. It
places a `Rows` for each Computer, which holds that Computer's items in a
Replica, so they show offline too, and an `Opened` for each item on screen:
`opened`, the bookmark in the stack, and `playing`, the video in the Watch.
The items of a Computer that is away are dimmed, except what is kept on this
device: a video, short or full, with its summary and transcript, or a
bookmark's text and summary.

A video opens as YouTube's do, in the kit's `Watch`, over the stack: the
video pinned at the top and, scrolling under it, its title, what is happening
to it, Done and its menu, the short or full version, and its summary,
transcript and cuts. While it has the whole screen, Connect's tab bar slides
away. Swiped down, or its chevron pressed, it shrinks into a mini player above
the tab bar that plays on while the library is browsed; a tap opens it again,
and a swipe down or its close stops it. `Library` keeps which video plays and
whether it is minimized (`playing`, `minimized`); opening another video
replaces it, and Done or the end of the video leaves it on screen, done. Its
menu's actions reach `Library` as one `ItemAsked`, as a row's menu does.

An open bookmark is its own page, in a frame, when its site allows that, with
its summary and text in a drawer over it. The Computer checks the page's
headers as it reads it, and keeps the answer as `framed`. Where the site does
not, or there is no internet, its text shows instead. The frame is sandboxed,
so the page cannot move the app. The page is immersive: on a phone the Hub
slides its tab bar away meanwhile.

On a phone it is swiped: between Up next and the Vault; a row in Up next to
the right for Done, a row in a folder to the left to put it back in Up next;
a bookmark or a folder to the right to go back; and a video down to the mini
player. Each has a button too.

## Usage

### Try it on fakes

```sh
pnpm -F @kestack/connect-plugin-library dev   # http://localhost:5189, with Kabuki DevTools
```

- `src/fake.ts` is the FakeWorld: fake Connect with Ada-MacBook and Studio,
  each running the real server in memory over fake tools
  (`server/library/fake.ts`) and seeded items, a fake device that keeps
  copies, and a fake address. Every video plays `src/samples/sample.mp4`.
- Pick a Story in DevTools, or drive the World with its Controls:
  `DownloadsHold`, `CuttingHolds`, `CuttingFails`, `ClaudeGoesAway`,
  `WebUnreachable`, `StorageIsFull`, Connect's own, and the rest.
- `dev/mounted.html` mounts it as Connect does, in fake mode, with the stories
  in the header's drawer. The same FakeWorld ships in `ui.mjs`, so fake mode
  can be turned on from About on a phone.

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
- `ui/actor-library/tests/stories.test.ts` plays every Story on the
  FakeWorld in `src/fake.ts`; the other tests there drive the Actor and its
  View on fake Computers.
- The server's logic, and the fake tools it runs on in tests and fakes, are in
  `server/library/`, which imports nothing from Node, so the UI can run it in
  the browser. `server/index.ts` runs it on the Computer's real tools.

### Check it before a Release

```sh
pnpm -F @kestack/connect-plugin-library check
```

- It checks types, runs the tests, builds `dist/package/`, and checks
  `tables.json` against the last build.
- A Computer needs yt-dlp and ffmpeg to start it, and Claude Code, signed in,
  for summaries and for cutting ads and filler talk.
