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
[`@kestack/connect-plugin`](../../kit/plugin/README.md) and laid out as every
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
`view/cards.tsx`, and a link shared to the app on a phone, or one in `?add=`,
is saved straight to Up next. It
places a `Rows` for each Computer, which reads that Computer's items from
the Collection in `ui/replica/`, so they show offline too, and an `Opened` for each item on screen:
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
not, or there is no internet, or the Hub's frame refuses frames, its text shows
instead. The frame is sandboxed, so the page cannot move the app. The page is
immersive: on a phone the Hub slides its tab bar away meanwhile.

On a phone it is swiped: between Up next and the Vault; a row in Up next to
the right for Done, a row in a folder to the left to put it back in Up next;
a bookmark or a folder to the right to go back; and a video down to the mini
player. Each has a button too.

## Layout

```
src/
├── plugin.ts, actions.ts, tables.ts   the doors both halves share
├── fake.ts                            the FakeWorld: fake Connect, the fake tools and Stories
├── server.ts                          the server on each Computer: libraryServer on the real tools
├── server/
│   ├── index.ts                       libraryServer({ tools }): the handlers, on the tools it is given
│   ├── actor-items/                   Items and an Item for each: every item's work and state
│   └── services/                      shelf, downloader (yt-dlp), setup, workshop (ffmpeg),
│                                      ears (the speech model), judge (Claude Code), pages
└── ui/                                the screen, in the Hub's frame
    ├── actor-library/                 Library, with Rows and Opened
    └── services/                      offline (copies on this device), address
```

- A handler only asks: a change is an Operation on `Items` or an `Item`,
  bounded in time, and a read goes through the `Shelf` service, the one place
  that reads and writes the table and an item's Files.
- Each tool is a service with a `contract/`, a `real/` and a `fake/`.
  `src/server.ts` builds the real ones; `src/fake.ts` the fake ones, with
  the knobs tests and Controls turn.
- `ui/` never imports `server/`: `ui.mjs` carries no server code and no fake
  mode. The FakeWorld runs only in `pnpm dev`, `dev/mounted.html` and tests.

## In the Hub's frame

The page runs in the Hub's sandboxed frame: it fetches nothing and keeps
nothing of its own beyond the kit's Store. Its limits:

- A video plays from the link the kit gives its File (`Files.link`), or from
  a copy kept on this device as a `blob:`. With neither, it says the video
  can't play here and offers its web page.
- A picture is never loaded from its site. The Computer keeps a copy (at most
  2 MB, png, jpeg, gif, webp or avif) beside the item as `items/<id>/picture`,
  and the page shows it with the kit's `FileImage`; without one it shows the
  site's first letter.
- A web page opens outside the frame, through the Hub (the kit's `Link`).
- On the web the frame refuses other frames, so an open bookmark shows its
  text when its frame is refused.

## Usage

### Try it on fakes

```sh
pnpm -F @kestack/connect-plugin-library dev   # http://localhost:5189, with Kabuki DevTools
```

- `src/fake.ts` is the FakeWorld: fake Connect with Ada-MacBook and Studio,
  each running the real server in memory over fake tools (each service's
  `fake/`) and seeded items, a fake device that keeps copies, and a fake
  address. Every video plays `dev/sample.mp4`.
- Pick a Story in DevTools, or drive the World with its Controls:
  `DownloadsHold`, `CuttingHolds`, `CuttingFails`, `ClaudeGoesAway`,
  `WebUnreachable`, `StorageIsFull`, Connect's own, and the rest.
- `dev/mounted.html` mounts it as Connect does, in fake mode, with the stories
  in the header's drawer. `ui.mjs` ships no FakeWorld: it would carry the
  server.

### Test it

```sh
pnpm -F @kestack/connect-plugin-library test
```

- `server/tests/server.test.ts` and `server/tests/trim.test.ts` run the
  server with `Plugin.test` over fake tools: saving, moving, folders, the
  queue, trims, failures, and a restart.
- `server/actor-items/tests/` drive `Items` and play its Stories on the fake
  Shelf.
- `server/services/shelf/tests/plan.test.ts` plans cuts on made-up quiet,
  noisy and music audio; each other service's `tests/` checks its `real/`.
- `tests/tables.test.ts` keeps the `library` table safe to ship against its
  snapshot.
- `ui/actor-library/tests/stories.test.ts` plays every Story on the
  FakeWorld in `src/fake.ts`; the other tests there drive the Actor and its
  View on fake Computers.
- `src/fake.ts` imports `server/index.ts`, never `src/server.ts`, whose
  real tools import Node modules: so `pnpm dev` runs the same server in the
  browser over the fake tools.

### Check it before a Release

```sh
pnpm -F @kestack/connect-plugin-library check
```

- It checks types, runs the tests, builds `dist/package/`, and checks
  `tables.json` against the last build.
- A Computer needs yt-dlp and ffmpeg to start it, and Claude Code, signed in,
  for summaries and for cutting ads and filler talk.
