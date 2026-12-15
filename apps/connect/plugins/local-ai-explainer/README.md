# @kestack/connect-plugin-local-ai-explainer

Turn a topic into a narrated series on this Computer

## Big picture

AI Explainer uses Connect’s Plugin kit and AI Toolkit to run one series at a time. The [Director skill](skills/ai-explainer-director/SKILL.md) asks the agent to research primary sources and teach through one recurring example. Each lesson moves from a question and a familiar problem to a definition, a worked example, a best practice and an exercise.

The agent supplies structured data. Remotion keeps the same illustrated world on screen through seven spoken beats. The agent directs original vector artwork and motion. Previously saved slide plans can still finish rendering. Completed videos are available while the remaining lessons render. A persistent StdTable holds requests, agent responses, ordered lesson records and watch history. The server's Director actor recovers every series and the journal, prepares the tools, and gives one Course child at a time its turn to render. It is the one writer of the journal; each Course writes its own series row. The table lives in `src/tables.ts`. The Collections in `ui/replica/` follow the catalog, session journal, playback positions and setup status. Videos stay in Plugin Files. The first start imports earlier JSON records and leaves the originals in place.

## Install

From this folder, run the following once for a Computer signed in to Connect. Use the same Cloud, Computer name and data home as the running CLI.

```sh
pnpm exec ke-connect add .
```

Install and sign in to Codex or Claude Code on the Computer. On startup, the server checks its pinned dependencies, installs missing packages with npm, and prepares a headless browser and the local Kokoro voice. The queue waits for setup while existing videos remain available. For Gemini, add an OpenRouter key for the Computer in Connect's **Settings → Computers → Keys**; the Plugin reads it as `CONNECT_KEY_OPENROUTER` and keeps no copy (an `openrouter.key` file left by an older Version is deleted at start). A new series is asked for in the app's chat: the agent proposes it on a Card and starts it once you approve. Gemini sends narration to OpenRouter. Either agent may use paid inference.

## Exports

This private Plugin has no package exports.

## Usage

```sh
pnpm dev    # the plug-in on its fakes, with Kabuki DevTools, at http://localhost:5190
pnpm test   # plays every Story, and tests the UI and the server
```

Open DevTools (bottom right) and pick a Story, or drive the fake Computer from World: `VideoToolsPrepare`, `VideoToolsFail`, `VideoToolsReady`, `KeySavedElsewhere`, `MakingHolds`, `MakingGoesOn`, `MakingFails`. The fakes play three short sample videos. On a phone on the same network, open the Network URL that `pnpm dev` prints.

### Create a series

Open AI Explainer and choose **+**, enter a topic and choose **Create**. **Options** holds the agent, model, voice, lesson count, goal and style. Leave the model blank for the agent’s default. An MCP client can call `create_explainer` with the same choices.

```json
{
  "topic": "Effect TS",
  "agent": "codex",
  "model": "",
  "voice": "kokoro"
}
```

- Use `explainer_status` with the returned `id` until the state is `ready` or `failed`. Use `list_explainers` to recover an ID.
- The home page shows the lesson to continue and the list of series with their progress. Open a series to see its lessons, then choose one to watch.
- After correcting a failure, open the series and choose **Try again**, or call `retry_explainer` with its `id`. Finished lessons stay available.

### Watch

A lesson plays over the whole screen, with its series, the lesson list and a timed transcript below it. Tap a line or a word to seek. Swipe down or press Escape to shrink it into a mini player that keeps playing while you browse; tap it to open it again, or swipe it down to close it. Finishing a video marks it watched; **Mark watched** changes that by hand. The **⋯** menu keeps the series on this device with Connect Files, saves the transcript, and leaves a timestamped note for the agent. Positions are saved as you watch, and held while the Computer is away until it answers again, for as long as the page stays open.

Open a series and choose **⋯ › How it was made** for the agent, model, voice and every run, and to export the session as JSONL. Keep session exports private.

### Where the code lives

```
src/
├── plugin.ts, actions.ts, tables.ts   the Plugin, its actions and its frozen table
├── assets/                            icon.svg
├── server/                            Plugin.server: thin handlers that ask the Director
│   ├── actor-director/                every series and the journal; a Course child per series
│   ├── services/                      studio (agent, voice, Remotion, Files), journal (its rows), key (OpenRouter)
│   └── migrations/                    dated imports of older records
└── ui/                                Plugin.ui in the Hub's frame
    ├── actor-explainer/               home, series, Watch, settings and history
    └── fake.ts                        fake mode: a fake Computer served over a MessageChannel, and the Stories
```

The UI never imports `server/`; tests that wire both live in `src/tests/`.

### Review the benchmark

The hand-directed benchmark, **The Art of Explanation**, uses the scripts and Remotion renderer in [examples/benchmark](examples/benchmark). Its records contain real production artifacts. New courses also capture agent events. To reproduce the benchmark, copy that folder into the private studio-v1 directory after setup. Use FFmpeg, FFprobe and a Python environment containing OpenAI Whisper. Use a fresh copy for new narration. Run the following inside that copy, then restart the plug-in.

```sh
npm install --prefix . --no-audit --no-fund @napi-rs/canvas@0.1.80
node speak.mjs
python3 align.py
node render.mjs 0 1 2 3 4 5 6 7 8 9 10 11 12
node install.mjs "$PLUGIN_DATA"
```

The normal renderer uses the local Whisper command when installed and estimates timings between narration boundaries otherwise. The [learning notes](skills/ai-explainer-director/LEARNING.md) are curated from reviews. In-app notes stay in the journal.

The second cut includes ten benchmark lessons and three retry stories about a lighthouse, a wind-up courier and a railway ticket. Each film uses one canvas drawing function with the same timing in Remotion and Skia. Remotion selects the composition and renders the cover. The default export uses Skia to draw 60 frames per second and FFmpeg to encode the MP4. Set `CHROMIUM=1` for a full Remotion browser render.

The installer publishes each course under a new file path and keeps the earlier files and watch history. Keep the series on this device again to have the second cut offline.
