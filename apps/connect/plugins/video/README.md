# @kestack/connect-plugin-video

The video Plugin: turns a YouTube link into a shorter video, its transcripts, a summary with chapters and the list of what was cut, on one Computer

## Big picture

A YouTube link becomes four things on the Computer the Instance runs on: a
shorter video, with silences, fillers, sponsor reads and small talk removed;
a full and a trimmed transcript; a summary with chapters; and every cut with
its reason, each playable as a short clip. It is the KE Video app from
`feat/ke-video` ported into a Plugin: its pipeline, prompts and arithmetic
stay, its CLI, detached workers, sockets and busy lock go. Everything runs in
the Plugin Server as Effect fibers. What a Plugin, an Instance, Plugin
Assets and an Asset Ref are is in [../../CONTEXT.md](../../CONTEXT.md), and
why in [../../docs/adr/](../../docs/adr/), above all 0016 (the API and MCP
over one set of services), 0020 and 0025 (the assets folder).

It has the shape every Plugin has ([ADR 0034](../../docs/adr/0034-a-plugin-is-a-contract-a-kabuki-server-and-a-kabuki-tree.md)):
the Contract in `src/plugin.ts`, a Kabuki server in `src/server/`, a Kabuki
tree in `src/ui/` and its icon, lucide's film, in `icon.svg`.
`server/serve.ts` is the server on any Edges: it opens `Plugin.table` from
`db/` and builds four services, each a contract and a real Layer, that know
no Node. `Library` keeps the Videos, their Detail and
their log; `Setup` checks the Computer and fetches speech; `Jobs` runs each
Video's steps, its `real/` holding the eight steps and the clip, and the pure
arithmetic and words, the cut and summary rules included, so they ship in
`server.mjs`; `Videos` creates one, lists them and reads what was made. The
API and the MCP tools are one line each onto them. Six more services are the
Edges, each a contract, a real Layer and a fake: `Disk` (`PLUGIN_DATA`),
`YouTube` (yt-dlp), `Media` (ffmpeg and ffprobe), `Claude` (one prompt, no
tools, over `@kestack/ai-toolkit/harness/claude`), `Speech` (sherpa-onnx and
Parakeet, ported from the speech module `feat/ke-video` had in ai-toolkit)
and `Machine` (tools on `PATH`, browsers, yt-dlp's config); the real ones run
programs through `Programs`, which holds `EdgeFailed`. `server/index.ts`
serves it on the real Edges; `server/fake.ts`, the `./fake` door, on the
fakes, which never touch Node, so fake mode runs the real engine in the tab.

The pipeline is the old app's: `info` (`yt-dlp -J`, and the thumbnail),
`download`, `audio` (16 kHz PCM and silences), `transcribe` (Parakeet, word
timings, piece by piece), `clean-up` (Claude picks sentences, then the cut
plan), `render`, `transcripts`, `summary` (Claude). Each step writes its
files whole, then marks itself done on the Video. A Stop, Restart or new
Release kills the process; on start every Video left `queued` or `running`
starts again from its first step not done, and `transcribe` from its first
piece not heard. Learnings Claude adds go to `PLUGIN_DATA/learnings.md`.

Concurrency is two lanes, one Semaphore each, per Instance. The network
lane, three wide, takes `info`, `download`, `clean-up` and `summary`: they
wait on YouTube or Claude and use little CPU. The heavy lane, one wide, takes
`audio`, `transcribe`, `render` and every clip: each of them alone fills the
cores or holds the 600 MB model, and two at once only make both slower.
`transcripts` takes no lane: it is a moment of arithmetic. Each Video is one
fiber in a `FiberMap`; a step holds its lane only while it runs, so three
Videos can download while a fourth renders. Interrupting a fiber, by Stop,
Delete or the Plugin stopping, closes the Scope of every child process,
which gets SIGTERM, then SIGKILL after three seconds. A clip waits behind
whatever heavy step runs. Limits: a Plugin killed with SIGKILL leaves its
children running; `transcribe` holds the whole PCM in memory, about 115 MB an
hour of video.

The UI keeps each Instance's videos, their Detail, their log and its Setup in
a std-toolkit Replica on the device, filled from `Videos`, `Detail`, `Log` and
`Setup`, and this device's choices (strength, Instance, layout, where each
video was left) in a second one. It hands the App two Views of one Instance:
its nested panel, every video on every Computer as a link to its page, and its
page area, the open video or, while none is, a page with each Instance's Setup.
`PluginUi.tree` runs them as the Plugin's own page, which the App's PluginHost
loads by its Release and draws at `/plugins/video`, lending it `PluginLinks`
and a `Store`.

## Exports

### `./api`

| Export          | What it does                                                                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `VideoPlugin`   | The Plugin Contract: its name, what it is about, its API and its MCP tools.                                                       |
| `VideoApi`      | The Plugin API: `Videos`, `Detail`, `Log`, `Create`, `Stop`, `Resume`, `Delete`, `MakeClip`, `Setup`, `RetrySetup`, `SetCookies`. |
| `VideoTools`    | The MCP tools: `list_videos`, `create_video`, `get_summary` and `get_transcript`.                                                 |
| `videoIdOf`     | The YouTube id a link names, or null, read from the link alone; `Create` uses the same.                                           |
| `Video`         | One Video, an Entity: its link, title, state, why it waits, each step's progress, latest line, error, result, asset refs, bytes.  |
| `Detail`        | A Video's transcripts, summary with chapters and cuts, an Entity with its `updatedAt`.                                            |
| `LogLine`       | One line of a Video's log, an Entity: its step, label and text.                                                                   |
| `STEPS`         | The eight steps, in order.                                                                                                        |
| `Step`          | One of the eight steps.                                                                                                           |
| `StepState`     | `pending`, `waiting` for its lane, `running`, `done` or `failed`.                                                                 |
| `StepProgress`  | One step of a Video: its state and progress from 0 to 1.                                                                          |
| `VideoState`    | `queued`, `running`, `stopped`, `failed` or `done`.                                                                               |
| `Waiting`       | What a queued Video waits for: `setup` or a `lane`.                                                                               |
| `Strength`      | How much is cut: `light`, `normal` or `heavy`.                                                                                    |
| `VideoAssets`   | The asset refs of a Video: thumbnail, short video, original, transcripts and summary as Markdown.                                 |
| `Outcome`       | The short video's length, the seconds removed of each kind, and how many cuts.                                                    |
| `Removed`       | Seconds removed as silence, fillers, ads and filler talk.                                                                         |
| `Transcript`    | The full transcript at times of the original and the trimmed one at times of the short video.                                     |
| `Summary`       | An overview, key points and chapters, each at times of both videos.                                                               |
| `Cuts`          | What the plan keeps, and each removed range with its kind, reason and words.                                                      |
| `Removal`       | One removed range.                                                                                                                |
| `CutKind`       | `silence`, `fillers`, `ad`, `ask` or `filler-talk`.                                                                               |
| `Range`         | A start and an end in seconds.                                                                                                    |
| `Line`          | One sentence of a transcript with its times.                                                                                      |
| `Clip`          | The asset ref of one cut's clip, and the seconds of it the cut removed.                                                           |
| `SetupState`    | Whether Setup is ready, whether it runs, and its steps in order.                                                                  |
| `SetupStep`     | One step of Setup: its name, title and status.                                                                                    |
| `SetupStepName` | `ffmpeg`, `ffprobe`, `yt-dlp`, `claude`, `cookies`, `speech-runtime`, `speech-model` or `ready`.                                  |
| `SetupStatus`   | `Pending`, `Running` with a percent and a line, `Done`, `Warning` with the browsers found, or `Blocked` with how to fix it.       |
| `Browser`       | A browser yt-dlp can take cookies from.                                                                                           |
| `VideoListing`  | A Video as the MCP tools list it.                                                                                                 |
| `Url`           | A link as `Create` takes it: trimmed, one to 2,000 characters.                                                                    |
| `VideoNotFound` | The error for a Video the Instance does not have.                                                                                 |
| `NotYouTube`    | The error for a link that names no YouTube video.                                                                                 |
| `VideoExists`   | The error for a link to a Video the Instance already has.                                                                         |
| `NotReady`      | The error for asking a Video for what it has not made yet.                                                                        |
| `ClipFailed`    | The error for a clip that could not be made, or a cut that does not exist.                                                        |
| `CookiesFailed` | The error for a yt-dlp config that could not be written.                                                                          |

### `./server`

| Export    | What it does                                                 |
| --------- | ------------------------------------------------------------ |
| `default` | The Plugin Server on the real Edges, for `serve` or `inTab`. |

### `./fake`

| Export           | What it does                                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| `fakeServer`     | The Plugin Server on the fake Edges, opening on `FAKE_SEEDS`, for `inTab` in fake mode.                              |
| `fakeServerWith` | The same with its beat, missing tools, cookies, speech, disk or seeds chosen, as the App's fake mode and tests need. |
| `fakeEdges`      | The six fake Edges: a scripted 40-second video about rivers, a sponsor read and an ask included.                     |
| `memoryDisk`     | The `Disk` Edge in memory.                                                                                           |
| `FAKE_SEEDS`     | Five Videos the fake opens on: one done, one stopped, one failed, one that runs and one queued behind it.            |

### `./ui`

| Export    | What it does                                                                                                                                              |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin page, made with `PluginUi.define` and `PluginUi.tree`: every video beside the page, a video's page while it is made or watched, and the Setup. |

## Usage

### Make a short video, and follow it

`Create` queues the Video and answers at once; `Videos` streams every change.
Trimmed from `src/server/tests/server.test.ts`, on the fake Edges.

```ts
const { video } = yield * videoAt(dataFolder());
const made = yield * video.Create({ url: LINK, strength: 'normal' });
expect(made.value).toMatchObject({ id: ID, state: 'queued' });
const done = yield * until(video, ID, ({ state }) => state === 'done');
expect(done.assets).toMatchObject({
  thumbnail: `${ASSETS}/thumbnail.jpg`,
  video: `${ASSETS}/video.mp4`,
  original: `${ASSETS}/original.mp4`,
});
const detail = yield * detailOf(video, ID);
expect(detail!.value.cuts!.removed).toContainEqual(
  expect.objectContaining({ kind: 'ad', reason: 'sponsor read for a VPN' }),
);
const clip = yield * video.MakeClip({ id: ID, n: 0 });
```

- `Videos`, `Detail` and `Log` answer in the std-toolkit replica format, as
  `bot` does: what changed after the Entity given, as one batch, then one
  batch per change; a deleted Video, Detail or line comes as its tombstone.
- A Video's `id` is its YouTube id. `waiting` says what a `queued` Video waits
  for, `setup` or a `lane`; each step carries its own state and progress.
- `Stop` interrupts the Video's fiber and leaves its done steps; `Resume`
  starts it from the first step not done; `Delete` stops it and removes its
  records, `PLUGIN_DATA/work/<id>/` and `assets/<id>/`.
- `MakeClip` makes the clip of cut `n` once, in the heavy lane; asks that come
  while it is made share the one run.

### Where the files are

Working files stay private in `PLUGIN_DATA/work/<id>/`: the details yt-dlp
gave, the PCM, silences, heard pieces, words, sentences, Claude's kept
answer, the plan and the render's parts. What a browser plays or reads goes
in the assets folder, and the API gives only its Asset Ref, made with
`Plugin.assets.ref`; the App puts the tunnel in front with `resolveAsset`.

```
assets/<id>/thumbnail.jpg       info
assets/<id>/original.mp4        download, moved here once whole
assets/<id>/video.mp4           render, moved here once its length is checked
assets/<id>/transcript.md       transcripts
assets/<id>/transcript-full.md  transcripts
assets/<id>/summary.md          summary
assets/<id>/clips/<n>-<hash>.mp4  MakeClip, named for its cut so a ref never goes stale
```

- Assets are public by design (ADR 0025): everything here comes from a public
  YouTube video. The model and the runtime sit in `PLUGIN_DATA/speech/`,
  never in the bundle.

### Setup

The server listens at once and reports Ready; Setup then runs as a fiber and
`Setup` streams it, and its Status Line says what Setup is busy with. Its steps run in this order: `ffmpeg`, `ffprobe`,
`yt-dlp` and `claude` on `PATH`, each Blocked with its install `command` when
missing; `cookies`, a Warning, with the browsers found on the Computer, when
yt-dlp's config takes no cookies; `speech-runtime` and `speech-model`,
downloaded with a percent; and `ready`.

```ts
yield * setup.retry;
expect(statusOf(last, 'ffmpeg')).toEqual({
  _tag: 'Blocked',
  message: 'ffmpeg is not installed on this computer.',
  instruction: 'Install it with `brew install ffmpeg`, then retry.',
  command: 'brew install ffmpeg',
});
yield * setup.setCookies('firefox');
```

- `ready` is the flag on `SetupState`; the step named `ready` mirrors it, Done
  when it is true and Pending otherwise, so a list can end on it.
- A Warning does not block. A Blocked tool does, but the speech downloads go
  on, so a fixed Computer needs only `RetrySetup`.
- `SetCookies` writes `--cookies-from-browser <browser>` into the user's own
  yt-dlp config, `~/.config/yt-dlp/config` unless another is already in use,
  and only when the User asks.
- While Setup is not ready, `Create` still queues; the Video waits with
  `waiting: 'setup'`.
- `Plugin.status` says each download, `Downloading speech model 40%` in
  steps of ten, then `Ready to make videos`; a Blocked step says `Videos wait
  for Setup: ffmpeg is not installed on this computer.` as a warning. A
  Computer already set up says nothing, so Ready clears `opening its videos`.
