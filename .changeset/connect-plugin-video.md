---
'@kestack/connect-plugin-video': patch
---

The video Plugin is new. Save a video link, and the Computer downloads it with yt-dlp, so it plays from anywhere and can be kept offline on a device.

- Its actions are `save_video`, `list_videos`, `video_info`, `retry_video` and `remove_video`, for its UI and agents alike, and `watch`, for its UI. A link already saved, however it is written, comes back instead of a second copy.
- It downloads one video at a time, the best mp4 up to 1080p, into its Files at `videos/<id>/video.mp4`. A download cut short by a restart is queued again, and removing a video deletes its Files.
- Its Status line reads `Downloading 2 of 5 — 40%`, then `Ready`. Without yt-dlp or ffmpeg it waits and says how to install them, such as `Needs yt-dlp: brew install yt-dlp ffmpeg`.
- Its UI has a bar to paste a link into and the videos of each Computer, played from the Computer. It keeps each Computer's list on this device, so a reload offline still shows it, and a save, a retry or a removal shows at once and goes back, with why, if the Computer refuses it. "Keep offline" copies a video to this device, under that account and Computer, and plays it from there, also offline; the copies go when the account signs out or the Computer goes. A page opened with `?add=<link>` asks to save that link.
- An offline copy now outlives an iOS relaunch. Each copy is an `.mp4` in OPFS with a `<name>.json` beside it, written once the video is whole; a copy without both is deleted. It no longer uses IndexedDB, so copies kept there before are dropped, and "Keep offline" fetches them again.
- "Keep offline" keeps the copy through the kit's Files, so inside Connect's apps the phone downloads it in the background. Copies kept before are carried over as they are.
- The Computer it shows is named under its title, which opens the list of them. While that Computer is away the list stays, read-only, and a change it did not take says so on its own row, with Try again.
