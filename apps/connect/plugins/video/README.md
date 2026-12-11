# @kestack/connect-plugin-video

The video Plugin: video links saved on each Computer, downloaded there with yt-dlp, trimmed there with a transcript and summary, played from it anywhere, and kept offline on a device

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
Video" does, asks to save that link, then drops it from the address. A
link shared from another app on the phone is saved at once to the Computer
picked, and Connect is told only once it is. A trimmed copy kept on the
device goes when its video is trimmed again or removed.
`VideoReplica` keeps each Computer's list on this device, so a reload
offline still shows it, read-only, and saving, retrying and removing are
`Plugin.mutation`s that show at once. One the Computer did not take says so
under its video, with Try again.

Trimming makes a shorter copy beside the original, at
`videos/<id>/trimmed-<when>.mp4`, one video at a time, in plain steps:
getting the speech model, listening, asking Claude, planning, writing the
summary, cutting. Each trim is a new file, and the one before it goes only
once the new one is kept, so cancelling leaves it whole. The `Ears`
service hears speech with Parakeet through sherpa-onnx, both fetched into
the Plugin's Files at `speech/` on the first trim and checked by size and
hash; the `Judge` runs Claude Code's own `claude -p`, with no tools and no
settings, to find sponsor reads and filler talk and write the summary; the
`Workshop` runs ffmpeg. Claude is asked for cuts once a video, each with
the lightest choice it goes at, kept at `videos/<id>/cuts.json`, so a
lighter choice never takes out more than a stronger one. Planning, in `server/edit/`, is pure: it measures
the video's own background level, shortens long pauses rather than
removing them, keeps breaths next to words, finds fillers no word covers,
and puts each cut at a quiet frame with both sides at an even level.
Without Claude the trim still takes out pauses and fillers and says what
is missing. The transcript and summary are Files beside the video, read
with `video_transcript` and `video_summary`, and the UI shows them full
screen beside the player.

## Usage

### Test it

```sh
pnpm -F @kestack/connect-plugin-video test
```

- `tests/server.test.ts` runs the server with `Plugin.test` and fake
  `Downloader` and `Setup` services: saving, the queue, progress, a failure
  and a retry, removing, missing tools and a restart.
- `tests/plan.test.ts` plans cuts on synthetic quiet, noisy and music
  audio; `tests/trim.test.ts` trims with fake `Workshop`, `Ears` and
  `Judge`: each choice, cancel, a restart, missing Claude, a video not in
  English, and each failure.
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
