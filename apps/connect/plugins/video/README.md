# @kestack/connect-plugin-video

The video Plugin: video links saved on each Computer, downloaded there with yt-dlp, played from it anywhere, and kept offline on a device

## Big picture

Save a video link, and the Computer downloads it, so it can be watched from
anywhere, and kept on a phone for a flight. It is laid out as every Plugin
is, like [bookmarks](../bookmarks/README.md), except that its server has
grown into `server/`. It is built on
[`@kestack/connect-plugin`](../../plugin/README.md). The words are in
[../../CONTEXT.md](../../CONTEXT.md); why a Plugin is shaped this way is in
[../../docs/adr/](../../docs/adr/), above all 0042 (a Plugin is actions,
tables and a UI).

Its server keeps one `videos` table and downloads one video at a time, in
the order they were saved. Saving answers at once with the video queued; a
link already saved, however it is written, comes back instead of a second
copy. A `Downloader` service asks yt-dlp for the title, channel, length and
thumbnail, then downloads the best mp4 up to 1080p into the Plugin's Files
at `videos/<id>/video.mp4`, with its progress. A `Setup` service checks
that yt-dlp and ffmpeg are on the Computer; while one is missing the queue
waits and the Status line says how to install it, such as `Needs yt-dlp:
brew install yt-dlp ffmpeg`. Otherwise it reads `Downloading 2 of 5 — 40%`,
then `Ready`. A download cut short by a restart is queued again. A failed
one can be retried; removing a video stops its download and deletes its
Files.

Its UI is one Kabuki Actor, `Video`: a bar to paste a link into, then the
videos of the Computer picked, newest first, each with its thumbnail and
state. A video that is ready plays from the Computer's Files url. "Keep
offline" copies it to this device, through the kit's `Files` for that
Computer: the private folder `connect-plugin/account/<a>/computer/<c>/`, or
its `files` database where that cannot write, and shows its progress; a
kept video plays from the device, also when offline, until "Remove offline
copy". The copies go with the account or the Computer when the kit tidies
them, and the old `video-offline` database and `videos/` folder are
deleted at start. A page opened with `?add=<link>`, as bookmarks' "Save to
Video" does, asks to save that link, then drops it from the address.
`VideoReplica` keeps each Computer's list on this device, so a reload
offline still shows it, read-only, and saving, retrying and removing are
`Plugin.mutation`s that show at once and go back with why if refused.

## Usage

### Test it

```sh
pnpm -F @kestack/connect-plugin-video test
```

- `tests/server.test.ts` runs the server with `Plugin.test` and fake
  `Downloader` and `Setup` services: saving, the queue, progress, a failure
  and a retry, removing, missing tools and a restart.
- `tests/yt-dlp.test.ts` checks the yt-dlp arguments, how its info and
  progress lines are read, and the install line for each OS, without
  running it.
- `tests/tables.test.ts` keeps the `videos` table safe to ship against its
  snapshot.
- `ui/actor-video/tests/` plays every Story on three fake Computers, each
  running the real server in memory over fake tools, with a fake device
  for offline copies, and checks that a save shows at once, a failed retry
  goes back, and a page opened again offline shows the list it kept.

### Check it before a Release

```sh
pnpm -F @kestack/connect-plugin-video check
```

- It type-checks video, runs its tests, builds `dist/package/`, and checks
  the new `tables.json` against the last build.
- A Computer needs yt-dlp and ffmpeg on its `PATH` to download; the Plugin
  runs without them and says how to install them.
