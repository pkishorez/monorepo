---
'@kestack/connect-plugin': patch
---

`Plugin.files` gives, on a Computer, the path on disk of a file in its Files with `onDisk(path)`, for tools such as ffmpeg that read and write real files. It is optional: Files kept in memory, as in `Plugin.test`, have none.
