# Plan: Bot, better Video, and the phone apps

Working file for `feat/connect-rebuild`. Deleted before the PR merges.
Agreed with the User; do not widen it.

## Who does what

| Stream | Owns                                                                                       | State   |
| ------ | ------------------------------------------------------------------------------------------ | ------- |
| Base   | MCP cleanup (done, ADR 0051), the Hub's line to an app's screen, the iPhone file trial     | running |
| Bot    | `apps/connect/plugins/bot`                                                                 | running |
| Video  | `apps/connect/plugins/video`                                                               | running |
| Phone  | `apps/connect/app`, `plugins/share-target`, the kit's device parts, the Hub's share picker | running |

Merge order: Phone, Video, Bot. Every stream branches from and merges back
into `feat/connect-rebuild`. Nothing merges to `main` or is published
without the User.

## Rules for every stream

- Read `apps/connect/AGENTS.md`, `apps/connect/CONTEXT.md`,
  `.claude/skills/kabuki-guidelines/SKILL.md` and the root `AGENTS.md` first.
- Stay in your folders. If you need the kit (`apps/connect/plugin`), make the
  smallest additive change, with a test, in its own commit, and say so in
  your report. Never change `cloud`, `cli`, `protocol` or another Plugin.
- No code comments (lint refuses them). Every State and failure has a Story.
- Before you finish: `pnpm lint` and `pnpm test` in every package touched,
  and `node apps/connect/cli/bin/ke-connect.mjs check apps/connect/plugins/<plugin>`.
- Commit as you go, small and named like the log. Do not push.
- This Mac has little free memory: run one heavy thing at a time, and stop
  every dev server, browser and model you start.

## Bot

Bots the User makes, each with its own sessions, on their own Computers.

- **A bot**: a name, instructions, a model (Claude only for now, but stored
  as harness + model), the apps it may use, web search and web reading on or
  off, and an optional schedule. It lives in the tables of the Computer it
  runs on; the UI shows every Computer's bots together.
- **Apps**: ticked per Plugin **and per Computer** ("Video on Mac mini",
  "Todos on any Computer"). Each picked Plugin has "Ask me" (default) or
  "Don't ask", marked as risky. "Ask me" stops only at tools whose MCP
  `destructiveHint` is true.
- **A session**: one conversation. Started by a message, "Run now" or the
  schedule. Every entry the ai-toolkit Agent gives is stored raw and projected
  on read (ADR 0029). States a person sees: Running, Needs you, Done, Failed,
  Stopped.
- **Schedule**: every day, or chosen weekdays, at a time, in the Computer's
  time zone. A missed run (asleep, off) happens once on waking, never a pile.
- **Inbox**: needs you, running, just finished, across every Computer.
  Approve, decline or answer right there.
- **Approvals survive**: a request waits for hours and across a restart of the
  Plugin or Computer. Approving after a restart resumes the session and lets
  exactly that call through, once. Declining tells the bot, which goes on.
- **Favourite models**: starred in the Bot's settings from what the Computer's
  harness offers; the first is the default for a new bot.
- **Access is checked in code**, not by the prompt: the Bot server puts a
  small MCP server of its own between the model and `Plugin.apps`, which
  lists only the picked tools, narrows `computer` to the picked ones, and
  refuses anything else.
- No files and no shell, ever. What a bot reads on the web is data, never
  instructions (ADR 0026).
- The server is a Kabuki tree running headless in the Plugin's `layer`: the
  scheduler, each live session and the approvals are parts of it. The UI is a
  second tree that only shows it.

Making a bot takes a name, instructions and apps; everything else is filled
in. Three places to learn: Inbox, a bot, a session.

## Video

- **Trim** a video after it is downloaded, or ask for both at once. Choices:
  `fillers` (only "um", "uh" and the like go, every pause stays), `light`,
  `normal`, `heavy`. The original is kept, so it can be trimmed again.
- Port the pipeline from `feat/ke-video` (`apps/ke-video/src/video/pipeline`),
  do not depend on that app.
- **Natural cuts**: the silence level comes from the video's own background
  noise; a long pause becomes a short one, never nothing; a cut lands at the
  quietest point; short fades hide it.
- Transcript (full and trimmed, following playback, tap to jump), summary,
  chapters. Speech to text runs on the Computer (English only for now).
  Claude, through ai-toolkit, judges ads and filler talk and writes the
  summary; without Claude, trimming silences and fillers still works.
- **Watching**: the drawer stays, and opens to a full screen with the player,
  transcript, summary and chapters, on a phone and a laptop.
- New actions for Bot, additive only, such as `trim_video`,
  `video_transcript` and `video_summary`.

## Phone

- Background downloads, haptics and notifications come from `plugins/*`,
  which exist. Only the Hub's own page has the native bridge (Capacitor gives
  it to the main frame alone), so an app's screen asks the Hub through the kit,
  by `postMessage`, as `FrameInsets` does. A Hub or a browser that does not
  answer means "no phone", and everything still works the web's way.
- "Keep offline" goes through one kit interface: keep, list, get, drop. A
  Plugin never knows where a file is or how it came. In a browser it streams
  into OPFS. In the apps the phone downloads it with the app closed, and the
  next time the app is open the file moves into OPFS in pieces.
- The phone's downloader sends no sign-in cookie, so Cloud gives a signed
  link to that one file, for a day.
- Share a link to Connect, pick an app, that app gets it. An app says in its
  definition that it takes links. Nothing else: no form, no rules.

**The trial** (iPhone 16 Pro, 2026-12-11, through `plugin-background-download`):

| What                                                   | Result                              |
| ------------------------------------------------------ | ----------------------------------- |
| 1 GB from the phone's files into OPFS, 2 MB pieces     | 13 to 20 s, 53 to 82 MB/s           |
| The same with 4 MB pieces                              | no faster, so 2 MB                  |
| App killed midway through the move                     | went on from the last written piece |
| 720 MB in 8 downloads, app killed right after starting | all done when the app opened again  |

It wrote in place from a Worker (`createSyncAccessHandle`, flushing each
piece), with each piece transferred through the frame, not copied. Capacitor's
debug logging was on, so a release build should be faster still.

## Not in this version

Agents outside Connect, push to a closed phone, sharing files, reviewing cuts
one by one, models other than Claude's.

## Log

- Base: MCP cleanup committed. NUMA account works.
- iPhone trial passed; Bot, Video and Phone are running on NUMA.
