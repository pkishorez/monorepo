---
'@kestack/connect-plugin-video': patch
---

The video Plugin turns a YouTube link into a shorter video, its transcripts, a summary with chapters and the list of what was cut, on the Computer its Instance runs on.

**Minor**

- Eight steps make a Video: `info`, `download`, `audio`, `transcribe` (Parakeet), `clean-up` (Claude picks what to cut, `light`, `normal` or `heavy`), `render`, `transcripts` and `summary`. Each cut, with its reason, plays as a short clip.
- Everything runs in the Plugin Server: downloads and Claude calls share one lane, three wide, and the heavy steps another, one wide. After a Stop, Restart or new Release, each unfinished Video starts again from its first step not done.
- The Plugin API is `Videos`, `Detail`, `Log`, `Create`, `Stop`, `Resume`, `Delete`, `MakeClip`, `Setup`, `RetrySetup` and `SetCookies`, and the MCP tools are `list_videos`, `create_video`, `get_summary` and `get_transcript`.
- A Video's files are in its Instance's assets folder, so the screens play the short and the original video straight from the Computer.
- Its page is its own Kabuki tree, shipped in its Package and drawn by the App at `/plugins/video`, each video at its own URL: the panel lists every video on every Computer, and with none open the page shows each Instance's Setup. Picked, it opens its first video.
- A video states its progress once, with the steps and log behind Details, and New video sits in the bar on desktop.
- `./fake` fakes every Edge without Node, so fake mode runs the real engine in the tab.

**Patch**

- It runs on the newer ai-toolkit.
