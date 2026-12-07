---
'@kestack/connect-plugin-video': patch
---

The video Plugin turns a YouTube link into a shorter video, its transcripts, a summary with chapters, and a list of what was cut. It does this on the Computer its Instance runs on.

**Breaking**

- `./fake`'s `fakeEdges` now has five services. `Machine` is gone.

**Minor**

- Eight steps make a Video: `info`, `download`, `audio`, `transcribe` (Parakeet), `clean-up`, `render`, `transcripts` and `summary`.
- In `clean-up`, Claude picks what to cut, at `light`, `normal` or `heavy`.
- Each cut plays as a short clip, with its reason.
- Everything runs in the Plugin Server.
- Downloads and Claude calls share one lane that runs three at a time. The heavy steps share another lane that runs one at a time.
- After a Stop, Restart or new Release, each unfinished Video starts again from its first step not done.
- The Plugin API is `Videos`, `Detail`, `Log`, `Create`, `Stop`, `Resume`, `Delete`, `MakeClip`, `Setup`, `RetrySetup` and `SetCookies`.
- The MCP tools are `list_videos`, `create_video`, `get_summary` and `get_transcript`.
- It has the shape every Plugin has. `src/contract/index.ts` defines it, and `src/server/` serves it as a Kabuki tree over its table in `db/`.
- The root, Library, keeps every Video, its Detail and its log. It answers the Contract with its Operations, one line each.
- Once Open, Library holds Files, which removes a deleted video's files.
- Library also holds Setup, which is Checking, Blocked or Ready.
- Only a Ready Setup holds Studio. Studio has the two lanes, one Video child per Video to make, and one Clip per clip asked for.
- Its services are the outside world only, each with a real Layer and a fake: `Disk`, `YouTube`, `Media`, `Claude` and `Speech`.
- The `Machine` service is gone. Each program's service now says whether it is ready and how to install it.
- Its doors are `./api`, `./server`, `./fake` and `./ui`. It ships its title and `icon.svg`.
- Library is Opening until it has read the table. Then it is Open, or Failed with why.
- When Library is Failed, every Operation and the Plugin's Status say why.
- `Stop` marks a Video stopped. This ends it in Studio and keeps its finished steps.
- Its Status Line says what Setup is busy with, such as `Downloading speech model 40%`, then `Ready to make videos`.
- The Status Line warns while a missing tool holds the videos back.
- A Video's files are in its Instance's assets folder, so the screens play the short and the original video straight from the Computer.
- Its page is its own Kabuki tree, shipped in its Package. The App draws it at `/plugins/video`, with each video at its own URL.
- The panel lists every video on every Computer.
- With no video open, the page shows each Instance's Setup.
- When picked, it opens its first video.
- A video shows its progress once. The steps and log are behind Details.
- On desktop, New video sits in the bar.
- `./fake` fakes every service without Node, so fake mode runs the real tree in the tab.
- YouTube, Media, Claude and Speech are Fakes with knobs: installed, cookies, refuses and offline.
- `fakeWorld` builds them for a test. `fakes` and `fakeServerOver` put them in an App's FakeWorld.
- Its seed videos are written as data into the table and the in-memory Disk. The tree opens on them as it would after a restart.

**Patch**

- It runs on the newer ai-toolkit.
- An Instance's Status reads the same as on the App's other screens, using the kit's `statusLine`.
- `RetrySetup` does nothing while Setup is Ready, so it never tears down the Videos being made.
- A Video waiting for Setup says `Waiting for Setup to finish`.
- It is released again: its Release Log has a Release with this server and page.
