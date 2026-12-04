# @kestack/connect-plugin-video

The video Plugin: turns a YouTube link into a shorter video, its transcripts, a summary with chapters and the list of what was cut, on one Computer

## Big picture

A YouTube link becomes four things on the Computer the Instance runs on: a
shorter video, with silences, fillers, sponsor reads and small talk removed;
a full and a trimmed transcript; a summary with chapters; and every cut with
its reason, each playable as a short clip. It is the KE Video app from
`feat/ke-video` ported into a Plugin: its pipeline, prompts and arithmetic
stay, its CLI, detached workers, sockets and busy lock go. What a Plugin, an
Instance, Plugin Assets and an Asset Ref are is in
[../../CONTEXT.md](../../CONTEXT.md), and why in
[../../docs/adr/](../../docs/adr/), above all
[0035](../../docs/adr/0035-a-plugin-tells-one-story-as-two-kabuki-trees.md)
(one story as two Kabuki trees), 0016 and 0025.

The server is one tree, started by `server/serve.ts` over the host's table.
**Library**, the root, needs only that table: it keeps every Video, its
Detail and its log there, answers the whole Contract with its Operations,
and gives the `Library` Capability. It is `Opening` until it has read the
table, then `Open`, or `Failed` with why, which every Operation and the
Plugin's Status then say. Once `Open` it holds **Files**, which removes a
deleted video's files from the Disk, and **Setup**, which is `Checking`,
`Blocked` or `Ready`: it asks YouTube, Media and Claude whether their
programs are there, checks yt-dlp's cookies and lets it use a browser's, and
fetches the speech runtime and model. Only in `Ready` does it hold
**Studio**, which gives two `Lanes`: network, three wide, for `info`,
`download`, `clean-up` and `summary`; heavy, one wide, for `audio`,
`transcribe`, `render` and every clip. Studio places one **Video** for each
Video still to make, its States the eight steps it runs, and one **Clip**
for each clip asked for. Work flows by data: a Video made while Setup is not
`Ready` waits with `waiting: 'setup'`; after a restart each starts again
from its first step not done, read from the table; Setup's Status Line goes
to `Plugin.status`.

The outside world is five services in `server/services/`, each a contract, a
real Layer and a fake: `YouTube` (yt-dlp and its cookies), `Media` (ffmpeg
and ffprobe), `Claude` (one prompt over `@kestack/ai-toolkit/harness/claude`),
`Speech` (sherpa-onnx and Parakeet) and `Disk` (`PLUGIN_DATA`). Each program's
service says itself whether it is ready and how to install it; the real ones
run programs through `Programs`. The fakes never touch Node and have knobs, so
fake mode runs the real tree in the tab and tests turn a fake midway. Fake
mode opens on seed videos written straight into the table and the in-memory
Disk (`server/db/seed.ts`), so the tree starts on them as after a restart.

The page is a second tree. **Videos**, the root, gives the Replicas (each
Instance's videos, Detail, log and Setup, and this device's choices). Its
**Library** lists every video on every Computer beside the page, with each
Instance's **Setup** while it is not ready and **NewVideo** to add one. Each
video is its own page, the **Video**, with its **Clip** player and its
**Log**. `PluginUi.tree` runs it as the Plugin's page at `/plugins/video`,
lent `ConnectUiHost` and a `Store`.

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

| Export    | What it does                                                    |
| --------- | --------------------------------------------------------------- |
| `default` | The Plugin Server on the real services, for `serve` or `inTab`. |

### `./fake`

| Export           | What it does                                                                                                                                                |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fakeServer`     | The Plugin Server on the fake services, opening on `FAKE_SEEDS`, for `inTab` in fake mode.                                                                  |
| `fakeServerWith` | The same with its beat, missing programs, cookies, speech, disk or seeds chosen, as tests need.                                                             |
| `fakeServerOver` | The Plugin Server opening on `FAKE_SEEDS` over a Layer built from `fakes`, so an App's one `FakeWorld` holds its knobs.                                     |
| `fakes`          | The Fakes `video.youtube`, `video.media`, `video.claude` and `video.speech`, on one in-memory Disk, for an App's `FakeWorld`.                               |
| `fakeEdges`      | The five fake services as one Layer: a scripted 40-second video about rivers, a sponsor read and an ask included.                                           |
| `fakeWorld`      | The fakes of `YouTube`, `Media`, `Claude` and `Speech` as a Kabuki `FakeWorld`, whose knobs a test or DevTools turns: installed, cookies, refuses, offline. |
| `memoryDisk`     | The `Disk` service in memory.                                                                                                                               |
| `FAKE_SEEDS`     | Five Videos the fake opens on: one done, one stopped, one failed, one that runs and one queued behind it.                                                   |

### `./ui`

| Export    | What it does                                                                                                                                              |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin page, made with `PluginUi.define` and `PluginUi.tree`: every video beside the page, a video's page while it is made or watched, and the Setup. |

## Usage

### Make a short video, and follow it

`Create` queues the Video and answers at once; `Videos` streams every change.
Trimmed from `src/server/tests/server.test.ts`, on the fake services.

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
- `Stop` marks the Video stopped, which ends its Video in Studio and keeps
  its done steps; `Resume` queues it again from the first step not done;
  `Delete` stops it and removes its records, `PLUGIN_DATA/work/<id>/` and
  `assets/<id>/`.
- `MakeClip` makes the clip of cut `n` once, as a Clip in the heavy lane;
  asks that come while it is made share the one run.
- The steps are the old app's: `info` (`yt-dlp -J`, and the thumbnail),
  `download`, `audio` (16 kHz PCM and silences), `transcribe` (Parakeet,
  piece by piece, resumed from the first piece not heard), `clean-up`
  (Claude picks sentences, then the cut plan), `render`, `transcripts` and
  `summary`. Each writes its files whole, then marks itself done. Learnings
  Claude adds go to `PLUGIN_DATA/learnings.md`.
- Ending a Video's step closes the Scope of its child processes: SIGTERM,
  then SIGKILL after three seconds. Limits: a Plugin killed with SIGKILL
  leaves its children running; `transcribe` holds the whole PCM in memory,
  about 115 MB an hour of video.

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

The server listens at once and reports Ready; Setup then checks, and `Setup`
streams what it finds. Its steps run in this order: `ffmpeg`, `ffprobe`,
`yt-dlp` and `claude`, each Blocked with its install `command` when missing;
`cookies`, a Warning with the browsers found, when yt-dlp's config takes no
cookies; `speech-runtime` and `speech-model`, downloaded with a percent; and
`ready`. Trimmed from `src/server/actor-library/tests/actor.test.ts`, which
turns the fakes' knobs.

```ts
const { video, control, told } =
  yield * library({ ...SET_UP, missing: ['ffmpeg'] });
const blocked = yield * setupUntil(video, settled);
expect(statusOf(blocked, 'ffmpeg')).toEqual({
  _tag: 'Blocked',
  message: 'ffmpeg is not installed on this computer.',
  instruction: 'Install it with `brew install ffmpeg`, then retry.',
  command: 'brew install ffmpeg',
});
yield *
  toldUntil(
    told,
    'Videos wait for Setup: ffmpeg is not installed on this computer.',
  );
yield *
  control('video.media', 'SetInstalled', {
    program: 'ffmpeg',
    installed: true,
  });
yield * video.RetrySetup();
yield * setupUntil(video, ({ ready }) => ready);
```

- `ready` is the flag on `SetupState`; the step named `ready` mirrors it, Done
  when it is true and Pending otherwise, so a list can end on it.
- A Warning does not block. A Blocked program does, but the speech downloads
  go on, so a fixed Computer needs only `RetrySetup`. A retry while Setup is
  `Ready` does nothing, so Studio and its Videos are never torn down by one.
- `SetCookies` writes `--cookies-from-browser <browser>` into the user's own
  yt-dlp config, `~/.config/yt-dlp/config` unless another is already in use,
  and only when the User asks.
- While Setup is not ready, `Create` still queues; the Video waits with
  `waiting: 'setup'` and `Waiting for Setup to finish`.
- `Plugin.status` says each download, `Downloading speech model 40%` in
  steps of ten, then `Ready to make videos`; a Blocked step says `Videos wait
  for Setup: ffmpeg is not installed on this computer.` as a warning. A
  Computer already set up says nothing, so Ready clears `Opening its videos`.
