---
'@kestack/connect': patch
'@kestack/connect-plugin': patch
'@kestack/connect-protocol': patch
'@kestack/connect-cloud': patch
'@kestack/connect-plugin-library': patch
'@kestack/connect-plugin-bot': patch
---

A Plugin checks its Computer before it starts. `Plugin.server(def, { checks })` takes an array, each giving `true` or what to do about it, and `Plugin.hasProgram` checks for a program. One that fails makes the Plugin Failed there with every message, is looked at again each minute, and holds an update while the Version before keeps running. `Plugin.define({ runs })` says a Plugin runs only as a process or only in Docker. A Plugin that crashes starts again after 1, 5 and 30 seconds before it is Failed. The Hub's Computers tab shows the whole reason with a Reload button, and an app that works on none of its Computers shows why on each. Library needs `yt-dlp` and `ffmpeg`, and Bot needs Claude Code, to start.
