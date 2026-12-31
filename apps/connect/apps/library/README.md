# @kestack/connect-app-library

YouTube videos kept on your own Computer, shortened and summed up by itself

## Big picture

Library is an App in Connect, built on
[@kestack/connect-sdk](../../connect/sdk/README.md). You add a YouTube link
and say how much to shorten it and whether to sum it up. The Computer does the
rest by itself: it reads what the video is, downloads it, listens to it, finds
what may go, cuts it and sums it up. The original stays, beside the short
video, the transcript, every cut with its reason, and the summary.

Each video is a Kabuki Actor, a Child of one Actor that says whose turn it is:
two videos are read and two downloaded at once, and one at a time is listened
to, cut or read by Claude. The next step is worked out from what is already
found, so a server that was killed, a failed step tried again and new settings
all go on with only what is still missing. A change of settings from Light to
Heavy cuts again, but asks Claude nothing.

yt-dlp, ffmpeg and Claude Code are the Computer's own. When one is missing or
signed out, `Tools` says which and what to do, and only the videos that need it
wait. They go on by themselves once a missing one is there, and at "Check again"
once you have signed in. The speech model, about 670 MB, is
downloaded the first time a video is listened to and checked against its
SHA-256. It hears English only. Claude is asked through
[@kestack/ai-toolkit](../../../../foundation/toolkits/ai-toolkit/README.md),
with no tools, no settings and no session kept, as a transcript is text by a
stranger. A transcript of more than 1,500 sentences is asked about in parts
that overlap.

An AI can add a video, look at the list, read a transcript or a summary, and
change, retry or delete a video. `Tools` is only for the App's own screen.

How an App is published is in [docs/apps.md](../../docs/apps.md).

## Usage

### On its own

```sh
pnpm -F @kestack/connect-app-library dev:fake
```

Library's own UI and server, real and in one page, with Kabuki DevTools over them.
Connect is a Fake: two Computers, Ada-MacBook and Ada-Mini, that can go away and come
back.

YouTube, the programs, the speech model and Claude are Fakes as well, and answer at once
unless one of their controls holds or breaks them.

- `src/world.ts` joins the Fakes in `src/fakes/` and the Flows.
- `pnpm test` plays every Flow in Chrome, at phone and desktop size, and keeps
  a picture of each in `fake/dist/flows/pictures/`.

### Build it

```sh
pnpm -F "@kestack/connect-app-library..." build
```

Builds the SDK and what else it uses, then writes `dist/app.json`,
`dist/server.mjs` and `dist/ui.mjs`, the files Connect installs on a Computer.

### Test it

```sh
pnpm -F @kestack/connect-app-library test
```

Runs the Actors' Stories, the handlers on a real client and server over Fakes,
a server killed during each step, the real programs this Computer has, and the App's
Flows in Chrome.

- `LIBRARY_ONLINE=1` also asks YouTube.
- `LIBRARY_SPEECH_DATA=<folder>` also listens to a sentence said by macOS,
  with the speech model in that folder, which it downloads when it is not
  there.

### Where it keeps things

```text
<data folder>/
├── app.sqlite            one row for each video, streamed live
├── speech/               the speech model and what runs it
└── videos/<videoId>/
    ├── original.mp4
    ├── picture.jpg
    ├── short-Light.mp4   the short video, named for how much it was shortened
    ├── words.json        the transcript, each word with its time
    ├── found-cuts.json   what Claude found, at every amount
    ├── cuts-Light.json   what was cut, and why
    └── summary.json
```

- A UI may read the two videos and the picture, at the paths a video's row
  gives. The rest comes from the `Notes` call.
- Work in progress is in a `work-…` folder beside them, deleted when the step
  ends or the server starts again.
