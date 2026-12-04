---
'@kestack/connect-plugin-video': patch
---

The video Plugin turns a YouTube link into a shorter video, its transcripts, a summary with chapters and the list of what was cut, on the Computer its Instance runs on.

**Breaking**

- `./fake`'s `fakeEdges` is five services, with no `Machine`.

**Minor**

- Eight steps make a Video: `info`, `download`, `audio`, `transcribe` (Parakeet), `clean-up` (Claude picks what to cut, `light`, `normal` or `heavy`), `render`, `transcripts` and `summary`. Each cut, with its reason, plays as a short clip.
- Everything runs in the Plugin Server: downloads and Claude calls share one lane, three wide, and the heavy steps another, one wide. After a Stop, Restart or new Release, each unfinished Video starts again from its first step not done.
- The Plugin API is `Videos`, `Detail`, `Log`, `Create`, `Stop`, `Resume`, `Delete`, `MakeClip`, `Setup`, `RetrySetup` and `SetCookies`, and the MCP tools are `list_videos`, `create_video`, `get_summary` and `get_transcript`.
- It has the shape every Plugin has: `src/contract/index.ts` defines it, and `src/server/` serves it as a Kabuki tree over its table in `db/`. The root, Library, keeps every Video, its Detail and its log and answers the Contract with its Operations, one line each. Once Open it holds Files, which removes a deleted video's files, and Setup, Checking, Blocked or Ready, which only when Ready holds Studio, with its two lanes, one Video child per Video to make and one Clip per clip asked for. Its services are the outside world only, each with a real Layer and a fake: `Disk`, `YouTube`, `Media`, `Claude` and `Speech`. The `Machine` service is gone: each program's service says itself whether it is ready and how to install it. Its doors are `./api`, `./server`, `./fake` and `./ui`, and it ships its title and `icon.svg`.
- Library is Opening until it has read the table, then Open, or Failed with why, which every Operation and the Plugin's Status then say. `Stop` marks a Video stopped, which ends it in Studio and keeps its done steps.
- Its Status Line says what Setup is busy with, such as `Downloading speech model 40%`, then `Ready to make videos`, and warns while a missing tool holds the videos back.
- A Video's files are in its Instance's assets folder, so the screens play the short and the original video straight from the Computer.
- Its page is its own Kabuki tree, shipped in its Package and drawn by the App at `/plugins/video`, each video at its own URL: the panel lists every video on every Computer, and with none open the page shows each Instance's Setup. Picked, it opens its first video.
- A video states its progress once, with the steps and log behind Details, and New video sits in the bar on desktop.
- `./fake` fakes every service without Node, so fake mode runs the real tree in the tab. YouTube, Media, Claude and Speech are Fakes with knobs (installed, cookies, refuses, offline); `fakeWorld` builds them for a test, and `fakes` and `fakeServerOver` put them in an App's FakeWorld. Its seed videos are written as data into the table and the in-memory Disk, so the tree opens on them as after a restart.

**Patch**

- It runs on the newer ai-toolkit.
- An Instance's Status reads as the App's other screens say it, from the kit's `statusLine`.
- `RetrySetup` while Setup is Ready does nothing, so it never tears down the Videos being made, and a Video waiting for Setup says `Waiting for Setup to finish`.
- It is released again: its Release Log has a Release with this server and page.
